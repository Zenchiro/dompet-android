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
import {
  applyChanges,
  getLastResetBackup,
  loadAll,
  replaceAll,
  type LastResetBackup,
} from "@/lib/db";
import { defaultSeed, generateId, parseBackup } from "@/lib/backup";
import { buildCsvImportBatch, parseTransactionsCsv } from "@/lib/csv";
import { saveSafetySnapshot } from "@/lib/snapshot-service";
import {
  computeBalances,
  computeNativeBalances,
  roundMoney,
} from "@/lib/finance-math";
import { normalizeMonthStartDay } from "@/lib/billing-cycle";
import { inferCategoryIcon } from "@/lib/category-icons";
import {
  applyThemeToDocument,
  DEFAULT_THEME_ACCENT,
  DEFAULT_THEME_MODE,
  isThemeAccent,
  isThemeMode,
  type ThemeAccent,
  type ThemeMode,
} from "@/lib/theme";
import type {
  Budget,
  Category,
  CategoryType,
  CurrencyCode,
  FinanceData,
  Settings,
  Transaction,
  TransactionType,
  Wallet,
  WalletRecord,
  WalletType,
} from "@/lib/types";

export interface TransactionInput {
  type: TransactionType;
  amount: number;
  wallet_id: string;
  to_wallet_id?: string | null;
  category_id?: string | null;
  note: string;
  date: string;
  exclude_from_stats?: boolean;
  native_amount?: number;
  native_currency?: CurrencyCode;
}

export interface WalletInput {
  name: string;
  type: WalletType;
  balance: number;
  color: string;
  icon: string;
  include_in_net_worth?: boolean;
  currency?: CurrencyCode;
  order_seq?: number;
}

interface UiPreferences {
  hideNetWorth: boolean;
  themeMode: ThemeMode;
  themeAccent: ThemeAccent;
}

interface UiPreferencesContextValue extends UiPreferences {
  toggleHideNetWorth: () => Promise<void>;
  updateThemeMode: (mode: ThemeMode) => Promise<void>;
  updateThemeAccent: (accent: ThemeAccent) => Promise<void>;
}

interface FinanceContextValue {
  settings: Settings;
  wallets: Wallet[];
  walletRecords: WalletRecord[];
  walletMap: Map<string, Wallet>;
  categories: Category[];
  categoryMap: Map<string, Category>;
  transactions: Transaction[];
  budgets: Budget[];
  loading: boolean;
  currency: CurrencyCode;
  monthStartDay: number;
  lastResetBackup: LastResetBackup | null;
  addTransaction: (input: TransactionInput) => Promise<void>;
  updateTransaction: (id: string, input: TransactionInput) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  addWallet: (input: WalletInput) => Promise<void>;
  updateWallet: (
    id: string,
    patch: Partial<WalletInput> & { is_archived?: boolean }
  ) => Promise<void>;
  deleteWallet: (id: string) => Promise<void>;
  moveWalletOrder: (id: string, direction: -1 | 1) => Promise<void>;
  reorderWallets: (orderedIds: string[]) => Promise<void>;
  addCategory: (name: string, type: CategoryType, color: string, icon?: string) => Promise<void>;
  updateCategory: (
    id: string,
    patch: { name?: string; color?: string; icon?: string }
  ) => Promise<void>;
  deleteCategory: (id: string, reassignToCategoryId?: string | null) => Promise<void>;
  upsertBudget: (categoryId: string, month: string, amount: number) => Promise<void>;
  deleteBudget: (id: string) => Promise<void>;
  updateCurrency: (currency: CurrencyCode) => Promise<void>;
  updateSubCurrency: (code: CurrencyCode, rate: number) => Promise<void>;
  deleteSubCurrency: (code: CurrencyCode) => Promise<void>;
  updateMonthStartDay: (day: number) => Promise<void>;
  importCsv: (csvText: string) => Promise<number>;
  importJson: (
    jsonText: string
  ) => Promise<{ wallets: number; transactions: number; budgets: number }>;
  resetAllData: () => Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);
const UiPreferencesContext = createContext<UiPreferencesContextValue | null>(null);

function extractUiPrefs(settings: Settings): UiPreferences {
  return {
    hideNetWorth: Boolean(settings.hide_net_worth),
    themeMode: isThemeMode(settings.theme_mode) ? settings.theme_mode : DEFAULT_THEME_MODE,
    themeAccent: isThemeAccent(settings.theme_accent)
      ? settings.theme_accent
      : DEFAULT_THEME_ACCENT,
  };
}

function mergeUiPrefs(base: Settings, prefs: UiPreferences): Settings {
  const merged: Settings = { ...base };
  if (prefs.hideNetWorth) merged.hide_net_worth = true;
  else delete merged.hide_net_worth;
  if (prefs.themeMode !== DEFAULT_THEME_MODE) merged.theme_mode = prefs.themeMode;
  else delete merged.theme_mode;
  if (prefs.themeAccent !== DEFAULT_THEME_ACCENT) merged.theme_accent = prefs.themeAccent;
  else delete merged.theme_accent;
  return merged;
}

const sortTransactions = (txs: Transaction[]) =>
  [...txs].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    if (a.created_at !== b.created_at) return a.created_at < b.created_at ? 1 : -1;
    return 0;
  });

const sortCategories = (cats: Category[]) =>
  [...cats].sort((a, b) => a.name.localeCompare(b.name));

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<FinanceData>({
    settings: { currency: "IDR" },
    wallets: [],
    categories: [],
    transactions: [],
    budgets: [],
  });
  const [loading, setLoading] = useState(true);
  const [lastResetBackup, setLastResetBackupState] = useState<LastResetBackup | null>(null);
  const [uiPrefs, setUiPrefs] = useState<UiPreferences>({
    hideNetWorth: false,
    themeMode: DEFAULT_THEME_MODE,
    themeAccent: DEFAULT_THEME_ACCENT,
  });
  const uiPrefsRef = useRef<UiPreferences>(uiPrefs);
  const settingsRef = useRef<Settings>(data.settings);

  useEffect(() => {
    uiPrefsRef.current = uiPrefs;
  }, [uiPrefs]);

  useEffect(() => {
    settingsRef.current = data.settings;
  }, [data.settings]);

  useEffect(() => {
    let cancelled = false;
    const rafId = requestAnimationFrame(async () => {
      try {
        let loaded = await loadAll();
        if (!loaded) {
          loaded = defaultSeed();
          await replaceAll(loaded);
        }
        const resetBackup = await getLastResetBackup();
        if (cancelled) return;
        const nextPrefs = extractUiPrefs(loaded.settings);
        uiPrefsRef.current = nextPrefs;
        setUiPrefs(nextPrefs);
        setData({
          settings: loaded.settings,
          wallets: loaded.wallets,
          categories: sortCategories(loaded.categories),
          transactions: sortTransactions(loaded.transactions),
          budgets: loaded.budgets,
        });
        setLastResetBackupState(resetBackup);
      } finally {
        if (!cancelled) setLoading(false);
      }
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, []);

  const currency: CurrencyCode = data.settings.currency ?? "IDR";

  const wallets: Wallet[] = useMemo(() => {
    const nativeBalances = computeNativeBalances(data.wallets, data.transactions, currency);
    const balances = computeBalances(
      data.wallets,
      data.transactions,
      currency,
      data.settings.sub_currencies,
      nativeBalances
    );
    return [...data.wallets]
      .sort(
        (a, b) =>
          (a.order_seq ?? Number.MAX_SAFE_INTEGER) - (b.order_seq ?? Number.MAX_SAFE_INTEGER) ||
          a.created_at.localeCompare(b.created_at)
      )
      .map((w) => ({
        ...w,
        balance: balances.get(w.id) ?? w.opening_balance,
        ...(nativeBalances.has(w.id) ? { native_balance: nativeBalances.get(w.id) } : {}),
      }));
  }, [data.wallets, data.transactions, data.settings.sub_currencies, currency]);

  const walletMap = useMemo(
    () => new Map(wallets.map((w) => [w.id, w])),
    [wallets]
  );

  const categoryMap = useMemo(
    () => new Map(data.categories.map((c) => [c.id, c])),
    [data.categories]
  );

  const addTransaction = useCallback(
    async (input: TransactionInput) => {
      const iso = new Date().toISOString();
      const tx: Transaction = {
        id: generateId("t"),
        type: input.type,
        amount: roundMoney(input.amount, currency),
        wallet_id: input.wallet_id,
        to_wallet_id: input.type === "transfer" ? input.to_wallet_id ?? null : null,
        category_id: input.type === "transfer" ? null : input.category_id ?? null,
        note: input.note,
        date: input.date,
        ...(input.exclude_from_stats ? { exclude_from_stats: true } : {}),
        ...(input.native_amount !== undefined && input.native_currency
          ? {
              native_amount: roundMoney(input.native_amount, input.native_currency),
              native_currency: input.native_currency,
            }
          : {}),
        created_at: iso,
        updated_at: iso,
      };
      setData((curr) => ({
        ...curr,
        transactions: sortTransactions([tx, ...curr.transactions]),
      }));
      await applyChanges({ put: { transactions: [tx] } });
    },
    [currency]
  );

  const updateTransaction = useCallback(
    async (id: string, input: TransactionInput) => {
      const existing = data.transactions.find((t) => t.id === id);
      if (!existing) return;
      const updatedTx: Transaction = {
        ...existing,
        type: input.type,
        amount: roundMoney(input.amount, currency),
        wallet_id: input.wallet_id,
        to_wallet_id: input.type === "transfer" ? input.to_wallet_id ?? null : null,
        category_id: input.type === "transfer" ? null : input.category_id ?? null,
        note: input.note,
        date: input.date,
        exclude_from_stats: input.exclude_from_stats ?? existing.exclude_from_stats,
        native_amount:
          input.native_amount !== undefined && input.native_currency
            ? roundMoney(input.native_amount, input.native_currency)
            : undefined,
        native_currency:
          input.native_amount !== undefined && input.native_currency
            ? input.native_currency
            : undefined,
        updated_at: new Date().toISOString(),
      };
      setData((curr) => ({
        ...curr,
        transactions: sortTransactions(
          curr.transactions.map((t) => (t.id === id ? updatedTx : t))
        ),
      }));
      await applyChanges({ put: { transactions: [updatedTx] } });
    },
    [data.transactions, currency]
  );

  const deleteTransaction = useCallback(async (id: string) => {
    setData((curr) => ({
      ...curr,
      transactions: curr.transactions.filter((t) => t.id !== id),
    }));
    await applyChanges({ remove: { transactions: [id] } });
  }, []);

  const addWallet = useCallback(
    async (input: WalletInput) => {
      const iso = new Date().toISOString();
      const maxOrder = data.wallets.reduce(
        (m, w, idx) => Math.max(m, w.order_seq ?? idx),
        -1
      );
      const isForeign = Boolean(input.currency && input.currency !== currency);
      const foreignCur = isForeign ? input.currency! : undefined;
      const rate = foreignCur ? data.settings.sub_currencies?.[foreignCur] ?? 1 : 1;
      const openingPrimary = isForeign
        ? roundMoney(input.balance * rate, currency)
        : roundMoney(input.balance, currency);
      const nativeOpening = foreignCur
        ? roundMoney(input.balance, foreignCur)
        : undefined;
      const wallet: WalletRecord = {
        id: generateId("w"),
        name: input.name,
        type: input.type,
        opening_balance: openingPrimary,
        ...(nativeOpening !== undefined ? { native_opening_balance: nativeOpening } : {}),
        color: input.color,
        icon: input.icon,
        is_archived: false,
        include_in_net_worth: input.include_in_net_worth ?? true,
        order_seq: input.order_seq ?? maxOrder + 1,
        ...(foreignCur ? { currency: foreignCur } : {}),
        created_at: iso,
        updated_at: iso,
      };
      setData((curr) => ({ ...curr, wallets: [...curr.wallets, wallet] }));
      await applyChanges({ put: { wallets: [wallet] } });
    },
    [data.wallets, data.settings.sub_currencies, currency]
  );

  const updateWallet = useCallback(
    async (id: string, patch: Partial<WalletInput> & { is_archived?: boolean }) => {
      const existing = data.wallets.find((w) => w.id === id);
      if (!existing) return;

      const { balance: targetBalance, currency: nextWalletCurrency, ...rest } = patch;
      const nowIso = new Date().toISOString();
      const resolvedCurrency =
        nextWalletCurrency !== undefined
          ? nextWalletCurrency === currency
            ? undefined
            : nextWalletCurrency
          : existing.currency;

      let adjustmentTx: Transaction | null = null;
      if (targetBalance !== undefined) {
        if (resolvedCurrency && resolvedCurrency !== currency) {
          const currentNative =
            computeNativeBalances([existing], data.transactions, currency).get(id) ??
            existing.native_opening_balance ??
            0;
          const nativeDelta = roundMoney(targetBalance - currentNative, resolvedCurrency);
          if (nativeDelta !== 0) {
            const rate = data.settings.sub_currencies?.[resolvedCurrency] ?? 1;
            const primaryDelta = roundMoney(nativeDelta * rate, currency);
            adjustmentTx = {
              id: generateId("t"),
              type: nativeDelta > 0 ? "income" : "expense",
              amount: Math.max(1, Math.abs(primaryDelta)),
              wallet_id: id,
              to_wallet_id: null,
              category_id: null,
              note: "Balance Adjustment",
              date: nowIso.slice(0, 10),
              exclude_from_stats: true,
              native_amount: Math.abs(nativeDelta),
              native_currency: resolvedCurrency,
              created_at: nowIso,
              updated_at: nowIso,
            };
          }
        } else {
          const currentBalance =
            computeBalances([existing], data.transactions, currency).get(id) ??
            existing.opening_balance;
          const delta = roundMoney(targetBalance - currentBalance, currency);
          if (delta !== 0) {
            adjustmentTx = {
              id: generateId("t"),
              type: delta > 0 ? "income" : "expense",
              amount: Math.abs(delta),
              wallet_id: id,
              to_wallet_id: null,
              category_id: null,
              note: "Balance Adjustment",
              date: nowIso.slice(0, 10),
              exclude_from_stats: true,
              created_at: nowIso,
              updated_at: nowIso,
            };
          }
        }
      }

      const updated: WalletRecord = {
        ...existing,
        ...rest,
        currency: resolvedCurrency,
        updated_at: nowIso,
      };

      setData((curr) => ({
        ...curr,
        wallets: curr.wallets.map((w) => (w.id === id ? updated : w)),
        transactions: adjustmentTx
          ? sortTransactions([adjustmentTx, ...curr.transactions])
          : curr.transactions,
      }));
      await applyChanges({
        put: {
          wallets: [updated],
          ...(adjustmentTx ? { transactions: [adjustmentTx] } : {}),
        },
      });
    },
    [data.wallets, data.transactions, data.settings.sub_currencies, currency]
  );

  const deleteWallet = useCallback(
    async (id: string) => {
      const deletedName = data.wallets.find((w) => w.id === id)?.name ?? "Deleted Wallet";
      const nowIso = new Date().toISOString();
      const removedTxIds: string[] = [];
      const convertedTxs: Transaction[] = [];
      const nextTxs: Transaction[] = [];

      for (const t of data.transactions) {
        const touchesDeleted = t.wallet_id === id || t.to_wallet_id === id;
        if (!touchesDeleted) {
          nextTxs.push(t);
          continue;
        }
        if (t.type === "transfer") {
          if (t.wallet_id === id && t.to_wallet_id && t.to_wallet_id !== id) {
            const converted: Transaction = {
              ...t,
              type: "income",
              wallet_id: t.to_wallet_id,
              to_wallet_id: null,
              category_id: null,
              exclude_from_stats: true,
              note: t.note ? `${t.note} (from ${deletedName})` : `Transfer from ${deletedName}`,
              updated_at: nowIso,
            };
            convertedTxs.push(converted);
            nextTxs.push(converted);
            continue;
          }
          if (t.to_wallet_id === id && t.wallet_id !== id) {
            const converted: Transaction = {
              ...t,
              type: "expense",
              wallet_id: t.wallet_id,
              to_wallet_id: null,
              category_id: null,
              exclude_from_stats: true,
              note: t.note ? `${t.note} (to ${deletedName})` : `Transfer to ${deletedName}`,
              updated_at: nowIso,
            };
            convertedTxs.push(converted);
            nextTxs.push(converted);
            continue;
          }
        }
        removedTxIds.push(t.id);
      }

      setData((curr) => ({
        ...curr,
        wallets: curr.wallets.filter((w) => w.id !== id),
        transactions: sortTransactions(nextTxs),
      }));
      await applyChanges({
        remove: {
          wallets: [id],
          transactions: removedTxIds,
        },
        put: {
          transactions: convertedTxs,
        },
      });
    },
    [data.wallets, data.transactions]
  );

  const moveWalletOrder = useCallback(
    async (id: string, direction: -1 | 1) => {
      const sorted = [...data.wallets].sort(
        (a, b) =>
          (a.order_seq ?? Number.MAX_SAFE_INTEGER) - (b.order_seq ?? Number.MAX_SAFE_INTEGER) ||
          a.created_at.localeCompare(b.created_at)
      );
      const idx = sorted.findIndex((w) => w.id === id);
      const targetIdx = idx + direction;
      if (idx === -1 || targetIdx < 0 || targetIdx >= sorted.length) return;
      const nowIso = new Date().toISOString();
      const swapped = [...sorted];
      [swapped[idx], swapped[targetIdx]] = [swapped[targetIdx], swapped[idx]];
      const reindexed = swapped.map((w, i) => ({ ...w, order_seq: i, updated_at: nowIso }));
      setData((curr) => ({ ...curr, wallets: reindexed }));
      await applyChanges({ put: { wallets: reindexed } });
    },
    [data.wallets]
  );

  const reorderWallets = useCallback(
    async (orderedIds: string[]) => {
      const orderMap = new Map(orderedIds.map((id, i) => [id, i]));
      const nowIso = new Date().toISOString();
      const updated = data.wallets.map((w) => {
        const seq = orderMap.get(w.id);
        return seq !== undefined ? { ...w, order_seq: seq, updated_at: nowIso } : w;
      });
      setData((curr) => ({ ...curr, wallets: updated }));
      await applyChanges({ put: { wallets: updated } });
    },
    [data.wallets]
  );

  const addCategory = useCallback(
    async (name: string, type: CategoryType, color: string, icon?: string) => {
      const iso = new Date().toISOString();
      const cat: Category = {
        id: generateId("c"),
        name,
        type,
        color,
        icon: icon || inferCategoryIcon(name, type),
        created_at: iso,
        updated_at: iso,
      };
      setData((curr) => ({
        ...curr,
        categories: sortCategories([...curr.categories, cat]),
      }));
      await applyChanges({ put: { categories: [cat] } });
    },
    []
  );

  const updateCategory = useCallback(
    async (id: string, patch: { name?: string; color?: string; icon?: string }) => {
      const existing = data.categories.find((c) => c.id === id);
      if (!existing) return;
      const updated: Category = {
        ...existing,
        ...patch,
        updated_at: new Date().toISOString(),
      };
      setData((curr) => ({
        ...curr,
        categories: sortCategories(
          curr.categories.map((c) => (c.id === id ? updated : c))
        ),
      }));
      await applyChanges({ put: { categories: [updated] } });
    },
    [data.categories]
  );

  const deleteCategory = useCallback(
    async (id: string, reassignToCategoryId?: string | null) => {
      const targetCatId = reassignToCategoryId || null;
      const nowIso = new Date().toISOString();

      const removedBudgetIds = data.budgets
        .filter((b) => b.category_id === id)
        .map((b) => b.id);
      const updatedTxs = data.transactions
        .filter((t) => t.category_id === id)
        .map((t) => ({ ...t, category_id: targetCatId, updated_at: nowIso }));

      setData((curr) => ({
        ...curr,
        categories: curr.categories.filter((c) => c.id !== id),
        budgets: curr.budgets.filter((b) => b.category_id !== id),
        transactions: curr.transactions.map((t) =>
          t.category_id === id ? { ...t, category_id: targetCatId, updated_at: nowIso } : t
        ),
      }));
      await applyChanges({
        remove: {
          categories: [id],
          budgets: removedBudgetIds,
        },
        put: {
          transactions: updatedTxs,
        },
      });
    },
    [data.budgets, data.transactions]
  );

  const upsertBudget = useCallback(
    async (categoryId: string, month: string, amount: number) => {
      const iso = new Date().toISOString();
      const rounded = roundMoney(amount, currency);
      const existing = data.budgets.find(
        (b) => b.category_id === categoryId && b.month === month
      );
      const saved: Budget = existing
        ? { ...existing, amount: rounded, updated_at: iso }
        : {
            id: generateId("b"),
            category_id: categoryId,
            month,
            amount: rounded,
            created_at: iso,
            updated_at: iso,
          };
      setData((curr) => ({
        ...curr,
        budgets: existing
          ? curr.budgets.map((b) => (b.id === existing.id ? saved : b))
          : [...curr.budgets, saved],
      }));
      await applyChanges({ put: { budgets: [saved] } });
    },
    [data.budgets, currency]
  );

  const deleteBudget = useCallback(async (id: string) => {
    setData((curr) => ({
      ...curr,
      budgets: curr.budgets.filter((b) => b.id !== id),
    }));
    await applyChanges({ remove: { budgets: [id] } });
  }, []);

  const updateCurrency = useCallback(
    async (nextCurrency: CurrencyCode) => {
      const nextSubs = { ...(data.settings.sub_currencies ?? {}) };
      delete nextSubs[nextCurrency];
      const nextSettings: Settings = mergeUiPrefs(
        {
          ...data.settings,
          currency: nextCurrency,
          sub_currencies: Object.keys(nextSubs).length > 0 ? nextSubs : undefined,
        },
        uiPrefsRef.current
      );
      if (!nextSettings.sub_currencies) delete nextSettings.sub_currencies;
      setData((curr) => ({ ...curr, settings: nextSettings }));
      await applyChanges({ settings: nextSettings });
    },
    [data.settings]
  );

  const updateSubCurrency = useCallback(
    async (code: CurrencyCode, rate: number) => {
      if (code === currency || !Number.isFinite(rate) || rate <= 0) return;
      const nextSubs = {
        ...(data.settings.sub_currencies ?? {}),
        [code]: roundMoney(rate, currency),
      };
      const nextSettings: Settings = mergeUiPrefs(
        { ...data.settings, sub_currencies: nextSubs },
        uiPrefsRef.current
      );
      setData((curr) => ({ ...curr, settings: nextSettings }));
      await applyChanges({ settings: nextSettings });
    },
    [data.settings, currency]
  );

  const deleteSubCurrency = useCallback(
    async (code: CurrencyCode) => {
      const nextSubs = { ...(data.settings.sub_currencies ?? {}) };
      delete nextSubs[code];
      const nextSettings: Settings = mergeUiPrefs(
        {
          ...data.settings,
          sub_currencies: Object.keys(nextSubs).length > 0 ? nextSubs : undefined,
        },
        uiPrefsRef.current
      );
      if (!nextSettings.sub_currencies) delete nextSettings.sub_currencies;
      setData((curr) => ({ ...curr, settings: nextSettings }));
      await applyChanges({ settings: nextSettings });
    },
    [data.settings]
  );

  const updateMonthStartDay = useCallback(
    async (day: number) => {
      const normalized = normalizeMonthStartDay(day);
      const nextSettings: Settings = mergeUiPrefs(
        {
          ...data.settings,
          month_start_day: normalized === 1 ? undefined : normalized,
        },
        uiPrefsRef.current
      );
      if (!nextSettings.month_start_day) delete nextSettings.month_start_day;
      setData((curr) => ({ ...curr, settings: nextSettings }));
      await applyChanges({ settings: nextSettings });
    },
    [data.settings]
  );

  const toggleHideNetWorth = useCallback(async () => {
    const nextPrefs: UiPreferences = {
      ...uiPrefsRef.current,
      hideNetWorth: !uiPrefsRef.current.hideNetWorth,
    };
    uiPrefsRef.current = nextPrefs;
    setUiPrefs(nextPrefs);
    await applyChanges({ settings: mergeUiPrefs(settingsRef.current, nextPrefs) });
  }, []);

  const updateThemeMode = useCallback(async (mode: ThemeMode) => {
    const nextPrefs: UiPreferences = {
      ...uiPrefsRef.current,
      themeMode: mode,
    };
    uiPrefsRef.current = nextPrefs;
    setUiPrefs(nextPrefs);
    await applyChanges({ settings: mergeUiPrefs(settingsRef.current, nextPrefs) });
  }, []);

  const updateThemeAccent = useCallback(async (accent: ThemeAccent) => {
    const nextPrefs: UiPreferences = {
      ...uiPrefsRef.current,
      themeAccent: accent,
    };
    uiPrefsRef.current = nextPrefs;
    setUiPrefs(nextPrefs);
    await applyChanges({ settings: mergeUiPrefs(settingsRef.current, nextPrefs) });
  }, []);

  const importCsv = useCallback(
    async (csvText: string): Promise<number> => {
      const rows = parseTransactionsCsv(csvText);
      if (rows.length === 0) return 0;

      const { newWallets, newCategories, newTransactions } = buildCsvImportBatch({
        rows,
        existingWallets: data.wallets,
        existingCategories: data.categories,
        currency,
        resolveCategoryIcon: inferCategoryIcon,
      });

      setData((curr) => ({
        ...curr,
        wallets: [...curr.wallets, ...newWallets],
        categories: sortCategories([...curr.categories, ...newCategories]),
        transactions: sortTransactions([...newTransactions, ...curr.transactions]),
      }));

      await applyChanges({
        put: {
          wallets: newWallets,
          categories: newCategories,
          transactions: newTransactions,
        },
      });

      return newTransactions.length;
    },
    [data.wallets, data.categories, currency]
  );

  const importJson = useCallback(
    async (
      jsonText: string
    ): Promise<{ wallets: number; transactions: number; budgets: number }> => {
      // Validate & parse before touching current data
      const parsed = parseBackup(jsonText);

      // Save safety snapshot of current data first
      const snapshotEntry = await saveSafetySnapshot(
        { ...data, settings: mergeUiPrefs(data.settings, uiPrefsRef.current) },
        "pre-restore"
      );
      setLastResetBackupState(snapshotEntry);

      await replaceAll(parsed);
      const nextPrefs = extractUiPrefs(parsed.settings);
      uiPrefsRef.current = nextPrefs;
      setUiPrefs(nextPrefs);
      setData({
        settings: parsed.settings,
        wallets: parsed.wallets,
        categories: sortCategories(parsed.categories),
        transactions: sortTransactions(parsed.transactions),
        budgets: parsed.budgets,
      });

      return {
        wallets: parsed.wallets.length,
        transactions: parsed.transactions.length,
        budgets: parsed.budgets.length,
      };
    },
    [data]
  );

  const resetAllData = useCallback(async () => {
    const mergedSettings = mergeUiPrefs(data.settings, uiPrefsRef.current);
    const snapshotEntry = await saveSafetySnapshot(
      { ...data, settings: mergedSettings },
      "pre-reset"
    );
    setLastResetBackupState(snapshotEntry);

    const cleared: FinanceData = {
      settings: mergedSettings,
      wallets: [],
      categories: data.categories,
      transactions: [],
      budgets: [],
    };
    await replaceAll(cleared);
    setData(cleared);
  }, [data]);

  const monthStartDay = normalizeMonthStartDay(data.settings.month_start_day);

  useEffect(() => {
    if (loading) return;
    applyThemeToDocument(uiPrefs.themeMode, uiPrefs.themeAccent);
  }, [loading, uiPrefs.themeMode, uiPrefs.themeAccent]);

  const uiPreferencesValue = useMemo<UiPreferencesContextValue>(
    () => ({
      hideNetWorth: uiPrefs.hideNetWorth,
      themeMode: uiPrefs.themeMode,
      themeAccent: uiPrefs.themeAccent,
      toggleHideNetWorth,
      updateThemeMode,
      updateThemeAccent,
    }),
    [
      uiPrefs.hideNetWorth,
      uiPrefs.themeMode,
      uiPrefs.themeAccent,
      toggleHideNetWorth,
      updateThemeMode,
      updateThemeAccent,
    ]
  );

  const contextValue = useMemo<FinanceContextValue>(
    () => ({
      settings: data.settings,
      wallets,
      walletRecords: data.wallets,
      walletMap,
      categories: data.categories,
      categoryMap,
      transactions: data.transactions,
      budgets: data.budgets,
      loading,
      currency,
      monthStartDay,
      lastResetBackup,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addWallet,
      updateWallet,
      deleteWallet,
      moveWalletOrder,
      reorderWallets,
      addCategory,
      updateCategory,
      deleteCategory,
      upsertBudget,
      deleteBudget,
      updateCurrency,
      updateSubCurrency,
      deleteSubCurrency,
      updateMonthStartDay,
      importCsv,
      importJson,
      resetAllData,
    }),
    [
      data.settings,
      wallets,
      data.wallets,
      walletMap,
      data.categories,
      categoryMap,
      data.transactions,
      data.budgets,
      loading,
      currency,
      monthStartDay,
      lastResetBackup,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addWallet,
      updateWallet,
      deleteWallet,
      moveWalletOrder,
      reorderWallets,
      addCategory,
      updateCategory,
      deleteCategory,
      upsertBudget,
      deleteBudget,
      updateCurrency,
      updateSubCurrency,
      deleteSubCurrency,
      updateMonthStartDay,
      importCsv,
      importJson,
      resetAllData,
    ]
  );

  return (
    <FinanceContext.Provider value={contextValue}>
      <UiPreferencesContext.Provider value={uiPreferencesValue}>
        {children}
      </UiPreferencesContext.Provider>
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

export function useUiPreferences() {
  const ctx = useContext(UiPreferencesContext);
  if (!ctx) {
    throw new Error("useUiPreferences must be used inside FinanceProvider");
  }
  return ctx;
}
