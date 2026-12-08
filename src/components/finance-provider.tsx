"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createInitialDemoState, DEMO_USER_ID } from "@/lib/demo-data";
import {
  downloadTextFile,
  exportStateToJson,
  parseTransactionsCsv,
} from "@/lib/csv";
import type {
  Budget,
  Category,
  CategoryType,
  CurrencyCode,
  FinanceState,
  Profile,
  Transaction,
  TransactionType,
  Wallet,
  WalletType,
} from "@/lib/types";

const DEMO_STORAGE_KEY = "dompet_demo_state_v1";
const CLOUD_CACHE_KEY = "dompet_cloud_cache_v1";
export const LAST_RESET_BACKUP_KEY = "dompet_last_reset_backup_v1";
const OFFLINE_QUEUE_KEY = "dompet_offline_queue_v1";

type QueuedMutation =
  | { id: string; kind: "add"; tempId: string; input: TransactionInput }
  | { id: string; kind: "update"; txId: string; input: TransactionInput }
  | { id: string; kind: "delete"; txId: string };

function isNetworkError(err: unknown): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /failed to fetch|networkerror|network request failed|load failed/i.test(msg);
}

function generateId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export type SyncStatus = "synced" | "syncing" | "demo" | "offline" | "error";

export interface TransactionInput {
  type: TransactionType;
  amount: number;
  wallet_id: string;
  to_wallet_id?: string | null;
  category_id?: string | null;
  note: string;
  date: string;
}

export interface WalletInput {
  name: string;
  type: WalletType;
  balance: number;
  color: string;
  icon: string;
  include_in_net_worth?: boolean;
}

interface FinanceContextValue extends FinanceState {
  loading: boolean;
  isDemo: boolean;
  syncStatus: SyncStatus;
  pendingOfflineCount: number;
  lastSyncedAt: string | null;
  currency: CurrencyCode;
  userId: string | null;
  quickAddOpen: boolean;
  setQuickAddOpen: (open: boolean) => void;
  refreshData: () => Promise<void>;
  addTransaction: (input: TransactionInput) => Promise<void>;
  updateTransaction: (id: string, input: TransactionInput) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  addWallet: (input: WalletInput) => Promise<void>;
  updateWallet: (id: string, patch: Partial<WalletInput> & { is_archived?: boolean }) => Promise<void>;
  deleteWallet: (id: string) => Promise<void>;
  addCategory: (name: string, type: CategoryType, color: string) => Promise<void>;
  updateCategory: (id: string, patch: { name?: string; color?: string }) => Promise<void>;
  deleteCategory: (id: string, reassignToCategoryId?: string | null) => Promise<void>;
  upsertBudget: (categoryId: string, month: string, amount: number) => Promise<void>;
  deleteBudget: (id: string) => Promise<void>;
  updateCurrency: (currency: CurrencyCode) => Promise<void>;
  importCsv: (csvText: string) => Promise<number>;
  importJson: (jsonText: string) => Promise<{ wallets: number; transactions: number; budgets: number }>;
  resetDemoData: () => void;
  resetAllData: () => Promise<void>;
  signOut: () => Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function applyTransactionToWallets(
  wallets: Wallet[],
  tx: Pick<Transaction, "type" | "amount" | "wallet_id" | "to_wallet_id">,
  direction: 1 | -1
): Wallet[] {
  const delta = tx.amount * direction;
  return wallets.map((w) => {
    if (tx.type === "income" && w.id === tx.wallet_id) {
      return { ...w, balance: w.balance + delta };
    }
    if (tx.type === "expense" && w.id === tx.wallet_id) {
      return { ...w, balance: w.balance - delta };
    }
    if (tx.type === "transfer") {
      if (w.id === tx.wallet_id) {
        return { ...w, balance: w.balance - delta };
      }
      if (tx.to_wallet_id && w.id === tx.to_wallet_id) {
        return { ...w, balance: w.balance + delta };
      }
    }
    return w;
  });
}

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const isDemo = !isSupabaseConfigured() || !supabase;

  const [state, setState] = useState<FinanceState>({
    profile: null,
    wallets: [],
    categories: [],
    transactions: [],
    budgets: [],
  });
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(isDemo ? "demo" : "syncing");
  const [pendingOfflineCount, setPendingOfflineCount] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  const readOfflineQueue = useCallback((): QueuedMutation[] => {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      return raw ? (JSON.parse(raw) as QueuedMutation[]) : [];
    } catch {
      return [];
    }
  }, []);

  const writeOfflineQueue = useCallback((queue: QueuedMutation[]) => {
    try {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
    } catch {
      // Ignore storage quota errors
    }
    setPendingOfflineCount(queue.length);
  }, []);

  const enqueueOfflineMutation = useCallback(
    (item: QueuedMutation) => {
      const next = [...readOfflineQueue(), item];
      writeOfflineQueue(next);
      setSyncStatus("offline");
    },
    [readOfflineQueue, writeOfflineQueue]
  );

  const saveDemoState = useCallback((next: FinanceState) => {
    setState(next);
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const cacheTimerRef = useRef<number | null>(null);
  const lastSyncMsRef = useRef<number>(0);
  const syncCursorRef = useRef<string | null>(null);

  const saveCloudCache = useCallback(
    (uid: string, next: FinanceState, cursorOverride?: string | null) => {
      if (typeof window === "undefined") return;
      if (cursorOverride !== undefined) {
        syncCursorRef.current = cursorOverride;
      }
      if (cacheTimerRef.current !== null) {
        window.clearTimeout(cacheTimerRef.current);
      }
      const cursorToSave = syncCursorRef.current;
      const write = () => {
        try {
          localStorage.setItem(
            CLOUD_CACHE_KEY,
            JSON.stringify({ userId: uid, state: next, cursor: cursorToSave })
          );
        } catch {
          // Ignore storage quota errors
        }
      };
      const ric = (
        window as Window & { requestIdleCallback?: (cb: () => void) => number }
      ).requestIdleCallback;
      if (typeof ric === "function") {
        ric(write);
      } else {
        cacheTimerRef.current = window.setTimeout(write, 50);
      }
    },
    []
  );

  const mergeDeltaRow = <T extends { id: string }>(
    list: T[],
    row: T & { deleted_at?: string | null },
    normalize?: (r: T) => T
  ): T[] => {
    if (row.deleted_at) {
      return list.filter((item) => item.id !== row.id);
    }
    const clean = normalize ? normalize(row) : row;
    const exists = list.some((item) => item.id === clean.id);
    return exists
      ? list.map((item) => (item.id === clean.id ? clean : item))
      : [...list, clean];
  };

  const fetchSupabaseData = useCallback(async () => {
    if (!supabase) return;
    setSyncStatus("syncing");
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const user = session?.user ?? null;

      if (!user) {
        setUserId(null);
        setLoading(false);
        return;
      }

      setUserId(user.id);
      const syncWindowStart = new Date(Date.now() - 2000).toISOString();
      const activeCursor = syncCursorRef.current;

      // Incremental Delta Sync when we already have a cursor for this user
      if (activeCursor) {
        const [profileRes, walletsRes, categoriesRes, txRes, budgetsRes] =
          await Promise.all([
            supabase
              .from("profiles")
              .select("*")
              .eq("id", user.id)
              .gt("updated_at", activeCursor)
              .maybeSingle(),
            supabase
              .from("wallets")
              .select("*")
              .eq("user_id", user.id)
              .gt("updated_at", activeCursor),
            supabase
              .from("categories")
              .select("*")
              .eq("user_id", user.id)
              .gt("updated_at", activeCursor),
            supabase
              .from("transactions")
              .select("*")
              .eq("user_id", user.id)
              .gt("updated_at", activeCursor),
            supabase
              .from("budgets")
              .select("*")
              .eq("user_id", user.id)
              .gt("updated_at", activeCursor),
          ]);

        const hasDeltaError =
          walletsRes.error ||
          categoriesRes.error ||
          txRes.error ||
          budgetsRes.error;

        if (!hasDeltaError) {
          const wDelta = walletsRes.data ?? [];
          const cDelta = categoriesRes.data ?? [];
          const tDelta = txRes.data ?? [];
          const bDelta = budgetsRes.data ?? [];

          if (
            profileRes.data ||
            wDelta.length > 0 ||
            cDelta.length > 0 ||
            tDelta.length > 0 ||
            bDelta.length > 0
          ) {
            setState((curr) => {
              let nextWallets = curr.wallets;
              for (const w of wDelta) {
                nextWallets = mergeDeltaRow(nextWallets, w, (row) => ({
                  ...row,
                  balance: Number(row.balance),
                  include_in_net_worth: row.include_in_net_worth ?? true,
                }));
              }

              let nextCategories = curr.categories;
              for (const c of cDelta) {
                nextCategories = mergeDeltaRow(nextCategories, c);
              }
              nextCategories = [...nextCategories].sort((a, b) =>
                a.name.localeCompare(b.name)
              );

              let nextTransactions = curr.transactions;
              for (const t of tDelta) {
                nextTransactions = mergeDeltaRow(nextTransactions, t, (row) => ({
                  ...row,
                  amount: Number(row.amount),
                }));
              }
              nextTransactions = [...nextTransactions].sort((a, b) =>
                b.date.localeCompare(a.date)
              );

              let nextBudgets = curr.budgets;
              for (const b of bDelta) {
                nextBudgets = mergeDeltaRow(nextBudgets, b, (row) => ({
                  ...row,
                  amount: Number(row.amount),
                }));
              }

              const merged: FinanceState = {
                profile: profileRes.data ?? curr.profile,
                wallets: nextWallets,
                categories: nextCategories,
                transactions: nextTransactions,
                budgets: nextBudgets,
              };
              saveCloudCache(user.id, merged, syncWindowStart);
              return merged;
            });
          } else {
            syncCursorRef.current = syncWindowStart;
          }

          lastSyncMsRef.current = Date.now();
          setSyncStatus("synced");
          setLastSyncedAt(new Date().toISOString());
          setLoading(false);
          return;
        }
        // If delta query errored (e.g. schema migration not yet run), fall back to full load
      }

      const PAGE_SIZE = 1000;
      const [profileRes, walletsRes, categoriesRes, firstTxRes, budgetsRes] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase
          .from("wallets")
          .select("*")
          .eq("user_id", user.id)
          .is("deleted_at", null)
          .order("created_at", { ascending: true }),
        supabase
          .from("categories")
          .select("*")
          .eq("user_id", user.id)
          .is("deleted_at", null)
          .order("name", { ascending: true }),
        supabase
          .from("transactions")
          .select("*")
          .eq("user_id", user.id)
          .is("deleted_at", null)
          .order("date", { ascending: false })
          .order("created_at", { ascending: false })
          .range(0, PAGE_SIZE - 1),
        supabase
          .from("budgets")
          .select("*")
          .eq("user_id", user.id)
          .is("deleted_at", null),
      ]);

      const allTxRows = [...(firstTxRes.data ?? [])];
      let offset = PAGE_SIZE;
      while (allTxRows.length === offset) {
        const { data: nextPage } = await supabase
          .from("transactions")
          .select("*")
          .eq("user_id", user.id)
          .is("deleted_at", null)
          .order("date", { ascending: false })
          .order("created_at", { ascending: false })
          .range(offset, offset + PAGE_SIZE - 1);
        if (!nextPage || nextPage.length === 0) break;
        allTxRows.push(...nextPage);
        if (nextPage.length < PAGE_SIZE) break;
        offset += PAGE_SIZE;
      }

      const nextState: FinanceState = {
        profile: profileRes.data ?? null,
        wallets: (walletsRes.data ?? []).map((w) => ({
          ...w,
          balance: Number(w.balance),
          include_in_net_worth: w.include_in_net_worth ?? true,
        })),
        categories: categoriesRes.data ?? [],
        transactions: allTxRows.map((t) => ({ ...t, amount: Number(t.amount) })),
        budgets: (budgetsRes.data ?? []).map((b) => ({ ...b, amount: Number(b.amount) })),
      };
      setState(nextState);
      saveCloudCache(user.id, nextState, syncWindowStart);
      lastSyncMsRef.current = Date.now();
      setSyncStatus("synced");
      setLastSyncedAt(new Date().toISOString());
    } catch {
      setSyncStatus("error");
    } finally {
      setLoading(false);
    }
  }, [supabase, saveCloudCache]);

  const realtimeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleRealtimeSync = useCallback(() => {
    if (realtimeTimerRef.current) {
      clearTimeout(realtimeTimerRef.current);
    }
    realtimeTimerRef.current = setTimeout(() => {
      fetchSupabaseData();
    }, 450);
  }, [fetchSupabaseData]);

  const flushingRef = useRef(false);
  const flushOfflineQueue = useCallback(async () => {
    if (isDemo || !supabase || !userId || flushingRef.current) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setSyncStatus("offline");
      return;
    }
    const queue = readOfflineQueue();
    if (queue.length === 0) return;

    flushingRef.current = true;
    setSyncStatus("syncing");
    const tempToRealId = new Map<string, string>();
    const remaining: QueuedMutation[] = [];

    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      try {
        if (item.kind === "add") {
          const { data, error } = await supabase
            .from("transactions")
            .insert({
              user_id: userId,
              type: item.input.type,
              amount: item.input.amount,
              wallet_id: item.input.wallet_id,
              to_wallet_id:
                item.input.type === "transfer" ? item.input.to_wallet_id ?? null : null,
              category_id:
                item.input.type === "transfer" ? null : item.input.category_id ?? null,
              note: item.input.note,
              date: item.input.date,
            })
            .select("id")
            .single();
          if (error) throw error;
          if (data?.id) tempToRealId.set(item.tempId, data.id);
        } else if (item.kind === "update") {
          const targetId = tempToRealId.get(item.txId) ?? item.txId;
          const { error } = await supabase
            .from("transactions")
            .update({
              type: item.input.type,
              amount: item.input.amount,
              wallet_id: item.input.wallet_id,
              to_wallet_id:
                item.input.type === "transfer" ? item.input.to_wallet_id ?? null : null,
              category_id:
                item.input.type === "transfer" ? null : item.input.category_id ?? null,
              note: item.input.note,
              date: item.input.date,
              updated_at: new Date().toISOString(),
            })
            .eq("id", targetId)
            .eq("user_id", userId);
          if (error) throw error;
        } else if (item.kind === "delete") {
          const targetId = tempToRealId.get(item.txId) ?? item.txId;
          const nowIso = new Date().toISOString();
          const { error } = await supabase
            .from("transactions")
            .update({ deleted_at: nowIso, updated_at: nowIso })
            .eq("id", targetId)
            .eq("user_id", userId);
          if (error) throw error;
        }
      } catch (err) {
        if (isNetworkError(err)) {
          remaining.push(...queue.slice(i));
          break;
        }
      }
    }

    writeOfflineQueue(remaining);
    flushingRef.current = false;

    if (remaining.length === 0) {
      await fetchSupabaseData();
    } else {
      setSyncStatus("offline");
    }
  }, [isDemo, supabase, userId, readOfflineQueue, writeOfflineQueue, fetchSupabaseData]);

  // Initial load (hydrate from local cache immediately, then revalidate in background)
  useEffect(() => {
    if (isDemo) {
      const id = requestAnimationFrame(() => {
        try {
          const raw = localStorage.getItem(DEMO_STORAGE_KEY);
          if (raw) {
            setState(JSON.parse(raw));
          } else {
            const initial = createInitialDemoState();
            localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(initial));
            setState(initial);
          }
        } catch {
          setState(createInitialDemoState());
        }
        setUserId(DEMO_USER_ID);
        setSyncStatus("demo");
        setLoading(false);
      });
      return () => cancelAnimationFrame(id);
    }

    const id = requestAnimationFrame(() => {
      setPendingOfflineCount(readOfflineQueue().length);
      try {
        const raw = localStorage.getItem(CLOUD_CACHE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            userId?: string;
            state?: FinanceState;
            cursor?: string | null;
          };
          if (parsed?.state) {
            setState(parsed.state);
            if (parsed.userId) setUserId(parsed.userId);
            if (parsed.cursor) syncCursorRef.current = parsed.cursor;
            setLoading(false);
          }
        }
      } catch {
        // Ignore corrupt cache
      }
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setSyncStatus("offline");
        setLoading(false);
      } else {
        fetchSupabaseData();
      }
    });

    const handleOnline = () => {
      flushOfflineQueue();
    };
    const handleOffline = () => {
      setSyncStatus("offline");
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "INITIAL_SESSION") return;
      if (
        event === "TOKEN_REFRESHED" &&
        Date.now() - lastSyncMsRef.current < 60_000
      ) {
        return;
      }
      if (event === "SIGNED_OUT") {
        syncCursorRef.current = null;
        try {
          localStorage.removeItem(CLOUD_CACHE_KEY);
          localStorage.removeItem(OFFLINE_QUEUE_KEY);
        } catch {
          // Ignore
        }
      }
      fetchSupabaseData();
    });

    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      subscription.unsubscribe();
    };
  }, [isDemo, fetchSupabaseData, flushOfflineQueue, readOfflineQueue, supabase]);

  useEffect(() => {
    if (!isDemo && userId && pendingOfflineCount > 0 && navigator.onLine) {
      const id = requestAnimationFrame(() => {
        flushOfflineQueue();
      });
      return () => cancelAnimationFrame(id);
    }
  }, [isDemo, userId, pendingOfflineCount, flushOfflineQueue]);

  // Supabase Realtime multi-device sync (direct payload merging)
  useEffect(() => {
    if (isDemo || !supabase || !userId) return;

    const handleRealtimePayload = (
      table: "wallets" | "transactions" | "categories" | "budgets" | "profiles",
      payload: {
        eventType: string;
        new: Record<string, unknown>;
        old: Record<string, unknown>;
      }
    ) => {
      const isDelete =
        payload.eventType === "DELETE" || Boolean(payload.new?.deleted_at);
      const rowId = String(
        (isDelete ? payload.old?.id ?? payload.new?.id : payload.new?.id) ?? ""
      );
      if (!rowId) {
        scheduleRealtimeSync();
        return;
      }

      setState((curr) => {
        let next = curr;
        if (table === "profiles" && payload.new) {
          next = { ...curr, profile: payload.new as unknown as Profile };
        } else if (table === "wallets") {
          const nextWallets = isDelete
            ? curr.wallets.filter((w) => w.id !== rowId)
            : mergeDeltaRow(
                curr.wallets,
                payload.new as unknown as Wallet,
                (row) => ({
                  ...row,
                  balance: Number(row.balance),
                  include_in_net_worth: row.include_in_net_worth ?? true,
                })
              );
          next = { ...curr, wallets: nextWallets };
        } else if (table === "categories") {
          const nextCats = (
            isDelete
              ? curr.categories.filter((c) => c.id !== rowId)
              : mergeDeltaRow(curr.categories, payload.new as unknown as Category)
          ).sort((a, b) => a.name.localeCompare(b.name));
          next = { ...curr, categories: nextCats };
        } else if (table === "transactions") {
          const nextTxs = (
            isDelete
              ? curr.transactions.filter((t) => t.id !== rowId)
              : mergeDeltaRow(
                  curr.transactions,
                  payload.new as unknown as Transaction,
                  (row) => ({ ...row, amount: Number(row.amount) })
                )
          ).sort((a, b) => b.date.localeCompare(a.date));
          next = { ...curr, transactions: nextTxs };
        } else if (table === "budgets") {
          const nextBudgets = isDelete
            ? curr.budgets.filter((b) => b.id !== rowId)
            : mergeDeltaRow(
                curr.budgets,
                payload.new as unknown as Budget,
                (row) => ({ ...row, amount: Number(row.amount) })
              );
          next = { ...curr, budgets: nextBudgets };
        }

        saveCloudCache(userId, next, new Date(Date.now() - 2000).toISOString());
        return next;
      });

      lastSyncMsRef.current = Date.now();
      setSyncStatus("synced");
      setLastSyncedAt(new Date().toISOString());
    };

    const channel = supabase
      .channel(`dompet-sync-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "wallets" }, (p) =>
        handleRealtimePayload("wallets", p)
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "transactions" }, (p) =>
        handleRealtimePayload("transactions", p)
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "categories" }, (p) =>
        handleRealtimePayload("categories", p)
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "budgets" }, (p) =>
        handleRealtimePayload("budgets", p)
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, (p) =>
        handleRealtimePayload("profiles", p)
      )
      .subscribe();

    return () => {
      if (realtimeTimerRef.current) {
        clearTimeout(realtimeTimerRef.current);
      }
      supabase.removeChannel(channel);
    };
  }, [isDemo, supabase, userId, scheduleRealtimeSync, saveCloudCache]);

  // Register PWA Service Worker
  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  const addTransaction = useCallback(
    async (input: TransactionInput) => {
      if (isDemo) {
        const iso = new Date().toISOString();
        const tx: Transaction = {
          id: generateId("t"),
          user_id: DEMO_USER_ID,
          type: input.type,
          amount: input.amount,
          wallet_id: input.wallet_id,
          to_wallet_id: input.type === "transfer" ? input.to_wallet_id ?? null : null,
          category_id: input.type === "transfer" ? null : input.category_id ?? null,
          note: input.note,
          date: input.date,
          created_at: iso,
          updated_at: iso,
        };
        const nextWallets = applyTransactionToWallets(state.wallets, tx, 1);
        saveDemoState({
          ...state,
          wallets: nextWallets,
          transactions: [tx, ...state.transactions].sort((a, b) => b.date.localeCompare(a.date)),
        });
        return;
      }

      if (!supabase || !userId) {
        throw new Error("You must be signed in to add a transaction.");
      }
      const prevState = state;
      const iso = new Date().toISOString();
      const tempId = generateId("temp-t");
      const optimisticTx: Transaction = {
        id: tempId,
        user_id: userId,
        type: input.type,
        amount: input.amount,
        wallet_id: input.wallet_id,
        to_wallet_id: input.type === "transfer" ? input.to_wallet_id ?? null : null,
        category_id: input.type === "transfer" ? null : input.category_id ?? null,
        note: input.note,
        date: input.date,
        created_at: iso,
        updated_at: iso,
      };
      const optimisticNext: FinanceState = {
        ...state,
        wallets: applyTransactionToWallets(state.wallets, optimisticTx, 1),
        transactions: [optimisticTx, ...state.transactions].sort((a, b) =>
          b.date.localeCompare(a.date)
        ),
      };
      setState(optimisticNext);
      saveCloudCache(userId, optimisticNext);

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        enqueueOfflineMutation({
          id: generateId("q"),
          kind: "add",
          tempId,
          input,
        });
        return;
      }

      setSyncStatus("syncing");
      try {
        const { data, error } = await supabase
          .from("transactions")
          .insert({
            user_id: userId,
            type: input.type,
            amount: input.amount,
            wallet_id: input.wallet_id,
            to_wallet_id: input.type === "transfer" ? input.to_wallet_id ?? null : null,
            category_id: input.type === "transfer" ? null : input.category_id ?? null,
            note: input.note,
            date: input.date,
          })
          .select("*")
          .single();
        if (error) {
          if (isNetworkError(error)) {
            enqueueOfflineMutation({
              id: generateId("q"),
              kind: "add",
              tempId,
              input,
            });
            return;
          }
          setState(prevState);
          saveCloudCache(userId, prevState);
          setSyncStatus("error");
          throw new Error(error.message || "Database operation failed");
        }
        if (data) {
          const savedTx: Transaction = { ...data, amount: Number(data.amount) };
          setState((curr) => {
            const updated: FinanceState = {
              ...curr,
              transactions: curr.transactions.map((t) => (t.id === tempId ? savedTx : t)),
            };
            saveCloudCache(userId, updated);
            return updated;
          });
        }
        setSyncStatus("synced");
        setLastSyncedAt(new Date().toISOString());
      } catch (err) {
        if (isNetworkError(err)) {
          enqueueOfflineMutation({
            id: generateId("q"),
            kind: "add",
            tempId,
            input,
          });
          return;
        }
        setState(prevState);
        saveCloudCache(userId, prevState);
        setSyncStatus("error");
        throw err instanceof Error ? err : new Error("Database operation failed");
      }
    },
    [isDemo, state, saveDemoState, saveCloudCache, enqueueOfflineMutation, supabase, userId]
  );

  const updateTransaction = useCallback(
    async (id: string, input: TransactionInput) => {
      if (isDemo) {
        const existing = state.transactions.find((t) => t.id === id);
        if (!existing) return;
        const revertedWallets = applyTransactionToWallets(state.wallets, existing, -1);
        const updatedTx: Transaction = {
          ...existing,
          type: input.type,
          amount: input.amount,
          wallet_id: input.wallet_id,
          to_wallet_id: input.type === "transfer" ? input.to_wallet_id ?? null : null,
          category_id: input.type === "transfer" ? null : input.category_id ?? null,
          note: input.note,
          date: input.date,
          updated_at: new Date().toISOString(),
        };
        const nextWallets = applyTransactionToWallets(revertedWallets, updatedTx, 1);
        saveDemoState({
          ...state,
          wallets: nextWallets,
          transactions: state.transactions
            .map((t) => (t.id === id ? updatedTx : t))
            .sort((a, b) => b.date.localeCompare(a.date)),
        });
        return;
      }

      if (!supabase || !userId) {
        throw new Error("You must be signed in to update a transaction.");
      }
      const prevState = state;
      const existing = state.transactions.find((t) => t.id === id);
      if (existing) {
        const revertedWallets = applyTransactionToWallets(state.wallets, existing, -1);
        const updatedTx: Transaction = {
          ...existing,
          type: input.type,
          amount: input.amount,
          wallet_id: input.wallet_id,
          to_wallet_id: input.type === "transfer" ? input.to_wallet_id ?? null : null,
          category_id: input.type === "transfer" ? null : input.category_id ?? null,
          note: input.note,
          date: input.date,
          updated_at: new Date().toISOString(),
        };
        const optimisticNext: FinanceState = {
          ...state,
          wallets: applyTransactionToWallets(revertedWallets, updatedTx, 1),
          transactions: state.transactions
            .map((t) => (t.id === id ? updatedTx : t))
            .sort((a, b) => b.date.localeCompare(a.date)),
        };
        setState(optimisticNext);
        saveCloudCache(userId, optimisticNext);
      }
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        enqueueOfflineMutation({
          id: generateId("q"),
          kind: "update",
          txId: id,
          input,
        });
        return;
      }

      setSyncStatus("syncing");
      try {
        const { error } = await supabase
          .from("transactions")
          .update({
            type: input.type,
            amount: input.amount,
            wallet_id: input.wallet_id,
            to_wallet_id: input.type === "transfer" ? input.to_wallet_id ?? null : null,
            category_id: input.type === "transfer" ? null : input.category_id ?? null,
            note: input.note,
            date: input.date,
            updated_at: new Date().toISOString(),
          })
          .eq("id", id)
          .eq("user_id", userId);
        if (error) {
          if (isNetworkError(error)) {
            enqueueOfflineMutation({
              id: generateId("q"),
              kind: "update",
              txId: id,
              input,
            });
            return;
          }
          setState(prevState);
          saveCloudCache(userId, prevState);
          setSyncStatus("error");
          throw new Error(error.message || "Database operation failed");
        }
        setSyncStatus("synced");
        setLastSyncedAt(new Date().toISOString());
      } catch (err) {
        if (isNetworkError(err)) {
          enqueueOfflineMutation({
            id: generateId("q"),
            kind: "update",
            txId: id,
            input,
          });
          return;
        }
        setState(prevState);
        saveCloudCache(userId, prevState);
        setSyncStatus("error");
        throw err instanceof Error ? err : new Error("Database operation failed");
      }
    },
    [isDemo, state, saveDemoState, saveCloudCache, enqueueOfflineMutation, supabase, userId]
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      if (isDemo) {
        const existing = state.transactions.find((t) => t.id === id);
        if (!existing) return;
        const nextWallets = applyTransactionToWallets(state.wallets, existing, -1);
        saveDemoState({
          ...state,
          wallets: nextWallets,
          transactions: state.transactions.filter((t) => t.id !== id),
        });
        return;
      }

      if (!supabase || !userId) {
        throw new Error("You must be signed in to delete a transaction.");
      }
      const prevState = state;
      const existing = state.transactions.find((t) => t.id === id);
      if (existing) {
        const optimisticNext: FinanceState = {
          ...state,
          wallets: applyTransactionToWallets(state.wallets, existing, -1),
          transactions: state.transactions.filter((t) => t.id !== id),
        };
        setState(optimisticNext);
        saveCloudCache(userId, optimisticNext);
      }
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        enqueueOfflineMutation({
          id: generateId("q"),
          kind: "delete",
          txId: id,
        });
        return;
      }

      setSyncStatus("syncing");
      try {
        const nowIso = new Date().toISOString();
        const { error } = await supabase
          .from("transactions")
          .update({ deleted_at: nowIso, updated_at: nowIso })
          .eq("id", id)
          .eq("user_id", userId);
        if (error) {
          if (isNetworkError(error)) {
            enqueueOfflineMutation({
              id: generateId("q"),
              kind: "delete",
              txId: id,
            });
            return;
          }
          setState(prevState);
          saveCloudCache(userId, prevState);
          setSyncStatus("error");
          throw new Error(error.message || "Database operation failed");
        }
        setSyncStatus("synced");
        setLastSyncedAt(new Date().toISOString());
      } catch (err) {
        if (isNetworkError(err)) {
          enqueueOfflineMutation({
            id: generateId("q"),
            kind: "delete",
            txId: id,
          });
          return;
        }
        setState(prevState);
        saveCloudCache(userId, prevState);
        setSyncStatus("error");
        throw err instanceof Error ? err : new Error("Database operation failed");
      }
    },
    [isDemo, state, saveDemoState, saveCloudCache, enqueueOfflineMutation, supabase, userId]
  );

  const addWallet = useCallback(
    async (input: WalletInput) => {
      if (isDemo) {
        const iso = new Date().toISOString();
        const wallet: Wallet = {
          id: generateId("w"),
          user_id: DEMO_USER_ID,
          ...input,
          include_in_net_worth: input.include_in_net_worth ?? true,
          is_archived: false,
          created_at: iso,
          updated_at: iso,
        };
        saveDemoState({ ...state, wallets: [...state.wallets, wallet] });
        return;
      }

      if (!supabase || !userId) {
        throw new Error("You must be signed in to add a transaction.");
      }
      setSyncStatus("syncing");
      const { error } = await supabase.from("wallets").insert({
        user_id: userId,
        ...input,
        include_in_net_worth: input.include_in_net_worth ?? true,
      });
      if (error) {
        setSyncStatus("error");
        throw new Error(error.message || "Database operation failed");
      }
      await fetchSupabaseData();
    },
    [isDemo, state, saveDemoState, supabase, userId, fetchSupabaseData]
  );

  const updateWallet = useCallback(
    async (id: string, patch: Partial<WalletInput> & { is_archived?: boolean }) => {
      if (isDemo) {
        saveDemoState({
          ...state,
          wallets: state.wallets.map((w) =>
            w.id === id ? { ...w, ...patch, updated_at: new Date().toISOString() } : w
          ),
        });
        return;
      }

      if (!supabase || !userId) {
        throw new Error("You must be signed in to update a wallet.");
      }
      const prevState = state;
      const optimisticNext: FinanceState = {
        ...state,
        wallets: state.wallets.map((w) =>
          w.id === id ? { ...w, ...patch, updated_at: new Date().toISOString() } : w
        ),
      };
      setState(optimisticNext);
      saveCloudCache(userId, optimisticNext);
      setSyncStatus("syncing");
      const { error } = await supabase
        .from("wallets")
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq("id", id)
        .eq("user_id", userId);
      if (error) {
        setState(prevState);
        saveCloudCache(userId, prevState);
        setSyncStatus("error");
        throw new Error(error.message || "Database operation failed");
      }
      setSyncStatus("synced");
      setLastSyncedAt(new Date().toISOString());
    },
    [isDemo, state, saveDemoState, saveCloudCache, supabase, userId]
  );

  const deleteWallet = useCallback(
    async (id: string) => {
      if (isDemo) {
        saveDemoState({
          ...state,
          wallets: state.wallets.filter((w) => w.id !== id),
          transactions: state.transactions.filter(
            (t) => t.wallet_id !== id && t.to_wallet_id !== id
          ),
        });
        return;
      }

      if (!supabase || !userId) {
        throw new Error("You must be signed in to delete a wallet.");
      }
      const prevState = state;
      const optimisticNext: FinanceState = {
        ...state,
        wallets: state.wallets.filter((w) => w.id !== id),
        transactions: state.transactions.filter(
          (t) => t.wallet_id !== id && t.to_wallet_id !== id
        ),
      };
      setState(optimisticNext);
      saveCloudCache(userId, optimisticNext);
      setSyncStatus("syncing");
      const nowIso = new Date().toISOString();
      const [txSoftRes, wSoftRes] = await Promise.all([
        supabase
          .from("transactions")
          .update({ deleted_at: nowIso, updated_at: nowIso })
          .eq("user_id", userId)
          .or(`wallet_id.eq.${id},to_wallet_id.eq.${id}`),
        supabase
          .from("wallets")
          .update({ deleted_at: nowIso, updated_at: nowIso })
          .eq("id", id)
          .eq("user_id", userId),
      ]);
      const err = txSoftRes.error || wSoftRes.error;
      if (err) {
        setState(prevState);
        saveCloudCache(userId, prevState);
        setSyncStatus("error");
        throw new Error(err.message || "Database operation failed");
      }
      setSyncStatus("synced");
      setLastSyncedAt(nowIso);
    },
    [isDemo, state, saveDemoState, saveCloudCache, supabase, userId]
  );

  const addCategory = useCallback(
    async (name: string, type: CategoryType, color: string) => {
      if (isDemo) {
        const cat: Category = {
          id: generateId("c"),
          user_id: DEMO_USER_ID,
          name,
          type,
          color,
          icon: "tag",
          created_at: new Date().toISOString(),
        };
        saveDemoState({ ...state, categories: [...state.categories, cat] });
        return;
      }

      if (!supabase || !userId) {
        throw new Error("You must be signed in to add a transaction.");
      }
      setSyncStatus("syncing");
      const { error } = await supabase.from("categories").insert({
        user_id: userId,
        name,
        type,
        color,
        icon: "tag",
      });
      if (error) {
        setSyncStatus("error");
        throw new Error(error.message || "Database operation failed");
      }
      await fetchSupabaseData();
    },
    [isDemo, state, saveDemoState, supabase, userId, fetchSupabaseData]
  );

  const updateCategory = useCallback(
    async (id: string, patch: { name?: string; color?: string }) => {
      if (isDemo) {
        saveDemoState({
          ...state,
          categories: state.categories.map((c) =>
            c.id === id ? { ...c, ...patch } : c
          ),
        });
        return;
      }

      if (!supabase || !userId) {
        throw new Error("You must be signed in to update a category.");
      }
      const prevState = state;
      const optimisticNext: FinanceState = {
        ...state,
        categories: state.categories.map((c) =>
          c.id === id ? { ...c, ...patch } : c
        ),
      };
      setState(optimisticNext);
      saveCloudCache(userId, optimisticNext);
      setSyncStatus("syncing");

      const { error } = await supabase
        .from("categories")
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq("id", id)
        .eq("user_id", userId);
      if (error) {
        setState(prevState);
        saveCloudCache(userId, prevState);
        setSyncStatus("error");
        throw new Error(error.message || "Database operation failed");
      }
      setSyncStatus("synced");
      setLastSyncedAt(new Date().toISOString());
    },
    [isDemo, state, saveDemoState, saveCloudCache, supabase, userId]
  );

  const deleteCategory = useCallback(
    async (id: string, reassignToCategoryId?: string | null) => {
      const targetCatId = reassignToCategoryId || null;

      if (isDemo) {
        saveDemoState({
          ...state,
          categories: state.categories.filter((c) => c.id !== id),
          budgets: state.budgets.filter((b) => b.category_id !== id),
          transactions: state.transactions.map((t) =>
            t.category_id === id ? { ...t, category_id: targetCatId } : t
          ),
        });
        return;
      }

      if (!supabase || !userId) {
        throw new Error("You must be signed in to delete a category.");
      }
      const prevState = state;
      const optimisticNext: FinanceState = {
        ...state,
        categories: state.categories.filter((c) => c.id !== id),
        budgets: state.budgets.filter((b) => b.category_id !== id),
        transactions: state.transactions.map((t) =>
          t.category_id === id ? { ...t, category_id: targetCatId } : t
        ),
      };
      setState(optimisticNext);
      saveCloudCache(userId, optimisticNext);
      setSyncStatus("syncing");

      if (targetCatId) {
        const { error: reassignErr } = await supabase
          .from("transactions")
          .update({ category_id: targetCatId })
          .eq("category_id", id)
          .eq("user_id", userId);
        if (reassignErr) {
          setState(prevState);
          saveCloudCache(userId, prevState);
          setSyncStatus("error");
          throw new Error(reassignErr.message || "Failed to reassign transactions");
        }
      }

      const nowIso = new Date().toISOString();
      const { error } = await supabase
        .from("categories")
        .update({ deleted_at: nowIso, updated_at: nowIso })
        .eq("id", id)
        .eq("user_id", userId);
      if (error) {
        setState(prevState);
        saveCloudCache(userId, prevState);
        setSyncStatus("error");
        throw new Error(error.message || "Database operation failed");
      }
      setSyncStatus("synced");
      setLastSyncedAt(new Date().toISOString());
    },
    [isDemo, state, saveDemoState, saveCloudCache, supabase, userId]
  );

  const upsertBudget = useCallback(
    async (categoryId: string, month: string, amount: number) => {
      if (isDemo) {
        const existing = state.budgets.find(
          (b) => b.category_id === categoryId && b.month === month
        );
        const iso = new Date().toISOString();
        const budgets = existing
          ? state.budgets.map((b) =>
              b.id === existing.id ? { ...b, amount, updated_at: iso } : b
            )
          : [
              ...state.budgets,
              {
                id: generateId("b"),
                user_id: DEMO_USER_ID,
                category_id: categoryId,
                month,
                amount,
                created_at: iso,
                updated_at: iso,
              } satisfies Budget,
            ];
        saveDemoState({ ...state, budgets });
        return;
      }

      if (!supabase || !userId) {
        throw new Error("You must be signed in to add a transaction.");
      }
      setSyncStatus("syncing");
      const { error } = await supabase.from("budgets").upsert(
        {
          user_id: userId,
          category_id: categoryId,
          month,
          amount,
          deleted_at: null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,category_id,month" }
      );
      if (error) {
        setSyncStatus("error");
        throw new Error(error.message || "Database operation failed");
      }
      await fetchSupabaseData();
    },
    [isDemo, state, saveDemoState, supabase, userId, fetchSupabaseData]
  );

  const deleteBudget = useCallback(
    async (id: string) => {
      if (isDemo) {
        saveDemoState({
          ...state,
          budgets: state.budgets.filter((b) => b.id !== id),
        });
        return;
      }

      if (!supabase || !userId) {
        throw new Error("You must be signed in to delete a budget.");
      }
      const prevState = state;
      const optimisticNext: FinanceState = {
        ...state,
        budgets: state.budgets.filter((b) => b.id !== id),
      };
      setState(optimisticNext);
      saveCloudCache(userId, optimisticNext);
      setSyncStatus("syncing");
      const nowIso = new Date().toISOString();
      const { error } = await supabase
        .from("budgets")
        .update({ deleted_at: nowIso, updated_at: nowIso })
        .eq("id", id)
        .eq("user_id", userId);
      if (error) {
        setState(prevState);
        saveCloudCache(userId, prevState);
        setSyncStatus("error");
        throw new Error(error.message || "Database operation failed");
      }
      setSyncStatus("synced");
      setLastSyncedAt(nowIso);
    },
    [isDemo, state, saveDemoState, saveCloudCache, supabase, userId]
  );

  const updateCurrency = useCallback(
    async (currency: CurrencyCode) => {
      if (isDemo) {
        if (!state.profile) return;
        saveDemoState({
          ...state,
          profile: {
            ...state.profile,
            currency,
            updated_at: new Date().toISOString(),
          },
        });
        return;
      }

      if (!supabase || !userId) {
        throw new Error("You must be signed in to add a transaction.");
      }
      setSyncStatus("syncing");
      const { error } = await supabase
        .from("profiles")
        .update({ currency, updated_at: new Date().toISOString() })
        .eq("id", userId);
      if (error) {
        setSyncStatus("error");
        throw new Error(error.message || "Database operation failed");
      }
      await fetchSupabaseData();
    },
    [isDemo, state, saveDemoState, supabase, userId, fetchSupabaseData]
  );

  const importCsv = useCallback(
    async (csvText: string): Promise<number> => {
      const rows = parseTransactionsCsv(csvText);
      if (rows.length === 0) return 0;

      const inferWalletType = (name: string): WalletType => {
        const lower = name.toLowerCase();
        if (lower.includes("cash")) return "cash";
        if (
          lower.includes("gopay") ||
          lower.includes("dana") ||
          lower.includes("shopee") ||
          lower.includes("paypal") ||
          lower.includes("e-money") ||
          lower.includes("ovo")
        ) {
          return "ewallet";
        }
        if (lower.includes("card")) return "credit";
        return "bank";
      };

      const WALLET_PALETTE = ["#10b981", "#3b82f6", "#06b6d4", "#a855f7", "#f97316", "#ec4899"];
      const walletByName = new Map(
        state.wallets.map((w) => [w.name.trim().toLowerCase(), w.id])
      );
      const catByKey = new Map(
        state.categories.map((c) => [`${c.type}:${c.name.trim().toLowerCase()}`, c.id])
      );

      // Collect missing wallets & categories
      const missingWalletNames: string[] = [];
      for (const r of rows) {
        if (r.walletName) {
          const k = r.walletName.trim().toLowerCase();
          if (!walletByName.has(k) && !missingWalletNames.some((n) => n.toLowerCase() === k)) {
            missingWalletNames.push(r.walletName.trim());
          }
        }
        if (r.type === "transfer" && r.toWalletName) {
          const k = r.toWalletName.trim().toLowerCase();
          if (!walletByName.has(k) && !missingWalletNames.some((n) => n.toLowerCase() === k)) {
            missingWalletNames.push(r.toWalletName.trim());
          }
        }
      }

      const missingCategories: Array<{ name: string; type: CategoryType }> = [];
      for (const r of rows) {
        if (r.type === "transfer" || !r.categoryName) continue;
        const catType: CategoryType = r.type === "income" ? "income" : "expense";
        const key = `${catType}:${r.categoryName.trim().toLowerCase()}`;
        if (
          !catByKey.has(key) &&
          !missingCategories.some(
            (c) => `${c.type}:${c.name.toLowerCase()}` === key
          )
        ) {
          missingCategories.push({ name: r.categoryName.trim(), type: catType });
        }
      }

      if (isDemo) {
        const iso = new Date().toISOString();
        const newWallets: Wallet[] = missingWalletNames.map((name, idx) => {
          const id = generateId("w");
          const wType = inferWalletType(name);
          walletByName.set(name.toLowerCase(), id);
          return {
            id,
            user_id: DEMO_USER_ID,
            name,
            type: wType,
            balance: 0,
            color: WALLET_PALETTE[(state.wallets.length + idx) % WALLET_PALETTE.length],
            icon: wType,
            is_archived: false,
            created_at: iso,
            updated_at: iso,
          };
        });

        const newCats: Category[] = missingCategories.map((c) => {
          const id = generateId("c");
          catByKey.set(`${c.type}:${c.name.toLowerCase()}`, id);
          return {
            id,
            user_id: DEMO_USER_ID,
            name: c.name,
            type: c.type,
            color: c.type === "income" ? "#10b981" : "#f97316",
            icon: "tag",
            created_at: iso,
          };
        });

        let updatedWallets = [...state.wallets, ...newWallets];
        const fallbackWalletId = updatedWallets[0]?.id;
        if (!fallbackWalletId) {
          throw new Error("Could not determine a wallet for imported transactions.");
        }

        const newTxs: Transaction[] = rows.map((row) => {
          const walletId =
            walletByName.get(row.walletName.trim().toLowerCase()) ?? fallbackWalletId;
          const toWalletId =
            row.type === "transfer" && row.toWalletName
              ? walletByName.get(row.toWalletName.trim().toLowerCase()) ?? null
              : null;
          const catType: CategoryType = row.type === "income" ? "income" : "expense";
          const categoryId =
            row.type !== "transfer" && row.categoryName
              ? catByKey.get(`${catType}:${row.categoryName.trim().toLowerCase()}`) ?? null
              : null;

          const tx: Transaction = {
            id: generateId("t"),
            user_id: DEMO_USER_ID,
            type: row.type,
            amount: row.amount,
            wallet_id: walletId,
            to_wallet_id: toWalletId,
            category_id: categoryId,
            note: row.note,
            date: row.date,
            created_at: iso,
            updated_at: iso,
          };
          updatedWallets = applyTransactionToWallets(updatedWallets, tx, 1);
          return tx;
        });

        saveDemoState({
          ...state,
          wallets: updatedWallets,
          categories: [...state.categories, ...newCats],
          transactions: [...newTxs, ...state.transactions].sort((a, b) =>
            b.date.localeCompare(a.date)
          ),
        });
        return newTxs.length;
      }

      if (!supabase || !userId) {
        throw new Error("You must be signed in to import transactions.");
      }

      setSyncStatus("syncing");

      if (missingWalletNames.length > 0) {
        const { data: insertedWallets, error: wErr } = await supabase
          .from("wallets")
          .insert(
            missingWalletNames.map((name, idx) => {
              const wType = inferWalletType(name);
              return {
                user_id: userId,
                name,
                type: wType,
                balance: 0,
                color: WALLET_PALETTE[(state.wallets.length + idx) % WALLET_PALETTE.length],
                icon: wType,
              };
            })
          )
          .select("id, name");
        if (wErr) {
          setSyncStatus("error");
          throw new Error(wErr.message || "Failed to create wallets during import");
        }
        for (const w of insertedWallets ?? []) {
          walletByName.set(w.name.trim().toLowerCase(), w.id);
        }
      }

      if (missingCategories.length > 0) {
        const { data: insertedCats, error: cErr } = await supabase
          .from("categories")
          .insert(
            missingCategories.map((c) => ({
              user_id: userId,
              name: c.name,
              type: c.type,
              color: c.type === "income" ? "#10b981" : "#f97316",
              icon: "tag",
            }))
          )
          .select("id, name, type");
        if (cErr) {
          setSyncStatus("error");
          throw new Error(cErr.message || "Failed to create categories during import");
        }
        for (const c of insertedCats ?? []) {
          catByKey.set(`${c.type}:${c.name.trim().toLowerCase()}`, c.id);
        }
      }

      const fallbackWalletId =
        state.wallets[0]?.id ?? Array.from(walletByName.values())[0];
      if (!fallbackWalletId) {
        throw new Error("Could not determine a wallet for imported transactions.");
      }

      const txPayloads = rows.map((row) => {
        const walletId =
          walletByName.get(row.walletName.trim().toLowerCase()) ?? fallbackWalletId;
        const toWalletId =
          row.type === "transfer" && row.toWalletName
            ? walletByName.get(row.toWalletName.trim().toLowerCase()) ?? null
            : null;
        const catType: CategoryType = row.type === "income" ? "income" : "expense";
        const categoryId =
          row.type !== "transfer" && row.categoryName
            ? catByKey.get(`${catType}:${row.categoryName.trim().toLowerCase()}`) ?? null
            : null;

        return {
          user_id: userId,
          type: row.type,
          amount: row.amount,
          wallet_id: walletId,
          to_wallet_id: toWalletId,
          category_id: categoryId,
          note: row.note,
          date: row.date,
        };
      });

      const CHUNK_SIZE = 200;
      for (let i = 0; i < txPayloads.length; i += CHUNK_SIZE) {
        const chunk = txPayloads.slice(i, i + CHUNK_SIZE);
        const { error: txErr } = await supabase.from("transactions").insert(chunk);
        if (txErr) {
          setSyncStatus("error");
          throw new Error(txErr.message || "Failed to import transactions batch");
        }
      }

      await fetchSupabaseData();
      return txPayloads.length;
    },
    [isDemo, state, saveDemoState, supabase, userId, fetchSupabaseData]
  );

  const importJson = useCallback(
    async (
      jsonText: string
    ): Promise<{ wallets: number; transactions: number; budgets: number }> => {
      const parsed = JSON.parse(jsonText) as Partial<FinanceState>;
      if (
        !parsed ||
        !Array.isArray(parsed.wallets) ||
        !Array.isArray(parsed.transactions) ||
        !Array.isArray(parsed.categories)
      ) {
        throw new Error("Invalid Dompet JSON backup file.");
      }

      const backupWallets = parsed.wallets;
      const backupCategories = parsed.categories;
      const backupTransactions = parsed.transactions;
      const backupBudgets = Array.isArray(parsed.budgets) ? parsed.budgets : [];

      if (isDemo) {
        const iso = new Date().toISOString();
        const nextState: FinanceState = {
          profile: state.profile
            ? {
                ...state.profile,
                currency: parsed.profile?.currency ?? state.profile.currency,
                updated_at: iso,
              }
            : null,
          wallets: backupWallets.map((w) => ({ ...w, user_id: DEMO_USER_ID })),
          categories: backupCategories.map((c) => ({ ...c, user_id: DEMO_USER_ID })),
          transactions: backupTransactions
            .map((t) => ({ ...t, user_id: DEMO_USER_ID }))
            .sort((a, b) => b.date.localeCompare(a.date)),
          budgets: backupBudgets.map((b) => ({ ...b, user_id: DEMO_USER_ID })),
        };
        saveDemoState(nextState);
        return {
          wallets: nextState.wallets.length,
          transactions: nextState.transactions.length,
          budgets: nextState.budgets.length,
        };
      }

      if (!supabase || !userId) {
        throw new Error("You must be signed in to restore a JSON backup.");
      }

      setSyncStatus("syncing");

      // 1. Map or create categories
      const catIdMap = new Map<string, string>();
      const existingCatByKey = new Map(
        state.categories.map((c) => [`${c.type}:${c.name.trim().toLowerCase()}`, c.id])
      );
      const missingCats = backupCategories.filter((c) => {
        const key = `${c.type}:${c.name.trim().toLowerCase()}`;
        const existingId = existingCatByKey.get(key);
        if (existingId) {
          catIdMap.set(c.id, existingId);
          return false;
        }
        return true;
      });

      if (missingCats.length > 0) {
        const { data: insertedCats, error: cErr } = await supabase
          .from("categories")
          .insert(
            missingCats.map((c) => ({
              user_id: userId,
              name: c.name,
              type: c.type,
              color: c.color || (c.type === "income" ? "#10b981" : "#f97316"),
              icon: c.icon || "tag",
            }))
          )
          .select("id, name, type");
        if (cErr) {
          setSyncStatus("error");
          throw new Error(cErr.message || "Failed to restore categories");
        }
        for (const ic of insertedCats ?? []) {
          existingCatByKey.set(`${ic.type}:${ic.name.trim().toLowerCase()}`, ic.id);
        }
        for (const mc of missingCats) {
          const newId = existingCatByKey.get(`${mc.type}:${mc.name.trim().toLowerCase()}`);
          if (newId) catIdMap.set(mc.id, newId);
        }
      }

      // 2. Compute transaction net delta per backup wallet so initial balance stays exact
      const txDeltaByWallet = new Map<string, number>();
      for (const t of backupTransactions) {
        if (t.type === "income") {
          txDeltaByWallet.set(t.wallet_id, (txDeltaByWallet.get(t.wallet_id) ?? 0) + Number(t.amount));
        } else if (t.type === "expense") {
          txDeltaByWallet.set(t.wallet_id, (txDeltaByWallet.get(t.wallet_id) ?? 0) - Number(t.amount));
        } else if (t.type === "transfer") {
          txDeltaByWallet.set(t.wallet_id, (txDeltaByWallet.get(t.wallet_id) ?? 0) - Number(t.amount));
          if (t.to_wallet_id) {
            txDeltaByWallet.set(t.to_wallet_id, (txDeltaByWallet.get(t.to_wallet_id) ?? 0) + Number(t.amount));
          }
        }
      }

      // 3. Map or create wallets
      const walletIdMap = new Map<string, string>();
      const existingWalletByName = new Map(
        state.wallets.map((w) => [w.name.trim().toLowerCase(), w.id])
      );
      const missingWallets = backupWallets.filter((w) => {
        const key = w.name.trim().toLowerCase();
        const existingId = existingWalletByName.get(key);
        if (existingId) {
          walletIdMap.set(w.id, existingId);
          return false;
        }
        return true;
      });

      if (missingWallets.length > 0) {
        const { data: insertedWallets, error: wErr } = await supabase
          .from("wallets")
          .insert(
            missingWallets.map((w) => ({
              user_id: userId,
              name: w.name,
              type: w.type,
              balance: Number(w.balance) - (txDeltaByWallet.get(w.id) ?? 0),
              color: w.color || "#10b981",
              icon: w.icon || w.type,
              is_archived: w.is_archived ?? false,
              include_in_net_worth: w.include_in_net_worth ?? true,
            }))
          )
          .select("id, name");
        if (wErr) {
          setSyncStatus("error");
          throw new Error(wErr.message || "Failed to restore wallets");
        }
        for (const iw of insertedWallets ?? []) {
          existingWalletByName.set(iw.name.trim().toLowerCase(), iw.id);
        }
        for (const mw of missingWallets) {
          const newId = existingWalletByName.get(mw.name.trim().toLowerCase());
          if (newId) walletIdMap.set(mw.id, newId);
        }
      }

      const fallbackWalletId =
        state.wallets[0]?.id ?? Array.from(walletIdMap.values())[0];

      // 4. Batch insert transactions
      const txPayloads = backupTransactions
        .map((t) => {
          const wId = walletIdMap.get(t.wallet_id) ?? fallbackWalletId;
          if (!wId) return null;
          return {
            user_id: userId,
            type: t.type,
            amount: Number(t.amount),
            wallet_id: wId,
            to_wallet_id: t.to_wallet_id ? walletIdMap.get(t.to_wallet_id) ?? null : null,
            category_id: t.category_id ? catIdMap.get(t.category_id) ?? null : null,
            note: t.note ?? "",
            date: t.date,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const CHUNK_SIZE = 200;
      for (let i = 0; i < txPayloads.length; i += CHUNK_SIZE) {
        const { error: txErr } = await supabase
          .from("transactions")
          .insert(txPayloads.slice(i, i + CHUNK_SIZE));
        if (txErr) {
          setSyncStatus("error");
          throw new Error(txErr.message || "Failed to restore transactions");
        }
      }

      // 5. Upsert budgets
      const budgetPayloads = backupBudgets
        .map((b) => {
          const cId = catIdMap.get(b.category_id);
          if (!cId) return null;
          return {
            user_id: userId,
            category_id: cId,
            month: b.month,
            amount: Number(b.amount),
            updated_at: new Date().toISOString(),
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (budgetPayloads.length > 0) {
        const { error: bErr } = await supabase
          .from("budgets")
          .upsert(budgetPayloads, { onConflict: "user_id,category_id,month" });
        if (bErr) {
          setSyncStatus("error");
          throw new Error(bErr.message || "Failed to restore budgets");
        }
      }

      await fetchSupabaseData();
      return {
        wallets: missingWallets.length,
        transactions: txPayloads.length,
        budgets: budgetPayloads.length,
      };
    },
    [isDemo, state, saveDemoState, supabase, userId, fetchSupabaseData]
  );

  const resetDemoData = useCallback(() => {
    if (!isDemo) return;
    const fresh = createInitialDemoState();
    saveDemoState(fresh);
  }, [isDemo, saveDemoState]);

  const resetAllData = useCallback(async () => {
    const iso = new Date().toISOString();
    const stamp = iso.slice(0, 19).replace(/[T:]/g, "-");
    const backupJson = exportStateToJson({
      profile: state.profile,
      wallets: state.wallets,
      categories: state.categories,
      transactions: state.transactions,
      budgets: state.budgets,
    });

    try {
      localStorage.setItem(
        LAST_RESET_BACKUP_KEY,
        JSON.stringify({ savedAt: iso, json: backupJson })
      );
    } catch {
      // Ignore storage quota errors
    }

    downloadTextFile(
      `dompet-pre-reset-backup-${stamp}.json`,
      backupJson,
      "application/json"
    );

    if (isDemo) {
      const fresh = createInitialDemoState();
      saveDemoState(fresh);
      return;
    }

    if (!supabase || !userId) {
      throw new Error("You must be signed in to reset data.");
    }

    setSyncStatus("syncing");
    const [txRes, budgetRes, walletRes] = await Promise.all([
      supabase.from("transactions").delete().eq("user_id", userId),
      supabase.from("budgets").delete().eq("user_id", userId),
      supabase.from("wallets").delete().eq("user_id", userId),
    ]);

    const err = txRes.error || budgetRes.error || walletRes.error;
    if (err) {
      setSyncStatus("error");
      throw new Error(err.message || "Failed to reset data");
    }

    const clearedState: FinanceState = {
      profile: state.profile,
      wallets: [],
      categories: state.categories,
      transactions: [],
      budgets: [],
    };
    setState(clearedState);
    saveCloudCache(userId, clearedState, new Date(Date.now() - 2000).toISOString());
    lastSyncMsRef.current = Date.now();
    setSyncStatus("synced");
    setLastSyncedAt(new Date().toISOString());
  }, [isDemo, state, saveDemoState, supabase, userId, saveCloudCache]);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }, [supabase, router]);

  const currency: CurrencyCode = state.profile?.currency ?? "IDR";

  return (
    <FinanceContext.Provider
      value={{
        ...state,
        loading,
        isDemo,
        syncStatus,
        pendingOfflineCount,
        lastSyncedAt,
        currency,
        userId,
        quickAddOpen,
        setQuickAddOpen,
        refreshData: fetchSupabaseData,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        addWallet,
        updateWallet,
        deleteWallet,
        addCategory,
        updateCategory,
        deleteCategory,
        upsertBudget,
        deleteBudget,
        updateCurrency,
        importCsv,
        importJson,
        resetDemoData,
        resetAllData,
        signOut,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error("useFinance must be used inside FinanceProvider");
  }
  return ctx;
}
