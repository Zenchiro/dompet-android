"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  applyChanges,
  getLastResetBackup,
  loadAll,
  replaceAll,
  setLastResetBackup,
  type LastResetBackup,
} from "@/lib/db";
import { buildBackup, defaultSeed, generateId, parseBackup } from "@/lib/backup";
import { parseTransactionsCsv } from "@/lib/csv";
import {
  computeBalances,
  openingBalanceForTarget,
  roundMoney,
} from "@/lib/finance-math";
import { fileStamp, saveSilently } from "@/lib/native-files";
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
}

export interface WalletInput {
  name: string;
  type: WalletType;
  balance: number;
  color: string;
  icon: string;
  include_in_net_worth?: boolean;
}

interface FinanceContextValue {
  settings: Settings;
  wallets: Wallet[];
  walletRecords: WalletRecord[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  loading: boolean;
  currency: CurrencyCode;
  quickAddOpen: boolean;
  setQuickAddOpen: (open: boolean) => void;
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
  addCategory: (name: string, type: CategoryType, color: string) => Promise<void>;
  updateCategory: (id: string, patch: { name?: string; color?: string }) => Promise<void>;
  deleteCategory: (id: string, reassignToCategoryId?: string | null) => Promise<void>;
  upsertBudget: (categoryId: string, month: string, amount: number) => Promise<void>;
  deleteBudget: (id: string) => Promise<void>;
  updateCurrency: (currency: CurrencyCode) => Promise<void>;
  importCsv: (csvText: string) => Promise<number>;
  importJson: (
    jsonText: string
  ) => Promise<{ wallets: number; transactions: number; budgets: number }>;
  resetAllData: () => Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

const sortTransactions = (txs: Transaction[]) =>
  [...txs].sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));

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
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [lastResetBackup, setLastResetBackupState] = useState<LastResetBackup | null>(null);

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
    const balances = computeBalances(data.wallets, data.transactions, currency);
    return data.wallets.map((w) => ({
      ...w,
      balance: balances.get(w.id) ?? w.opening_balance,
    }));
  }, [data.wallets, data.transactions, currency]);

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
      const wallet: WalletRecord = {
        id: generateId("w"),
        name: input.name,
        type: input.type,
        opening_balance: roundMoney(input.balance, currency),
        color: input.color,
        icon: input.icon,
        is_archived: false,
        include_in_net_worth: input.include_in_net_worth ?? true,
        created_at: iso,
        updated_at: iso,
      };
      setData((curr) => ({ ...curr, wallets: [...curr.wallets, wallet] }));
      await applyChanges({ put: { wallets: [wallet] } });
    },
    [currency]
  );

  const updateWallet = useCallback(
    async (id: string, patch: Partial<WalletInput> & { is_archived?: boolean }) => {
      const existing = data.wallets.find((w) => w.id === id);
      if (!existing) return;

      const { balance: targetBalance, ...rest } = patch;
      const nextOpening =
        targetBalance !== undefined
          ? openingBalanceForTarget(targetBalance, id, data.transactions, currency)
          : existing.opening_balance;

      const updated: WalletRecord = {
        ...existing,
        ...rest,
        opening_balance: nextOpening,
        updated_at: new Date().toISOString(),
      };
      setData((curr) => ({
        ...curr,
        wallets: curr.wallets.map((w) => (w.id === id ? updated : w)),
      }));
      await applyChanges({ put: { wallets: [updated] } });
    },
    [data.wallets, data.transactions, currency]
  );

  const deleteWallet = useCallback(
    async (id: string) => {
      const removedTxIds = data.transactions
        .filter((t) => t.wallet_id === id || t.to_wallet_id === id)
        .map((t) => t.id);

      setData((curr) => ({
        ...curr,
        wallets: curr.wallets.filter((w) => w.id !== id),
        transactions: curr.transactions.filter(
          (t) => t.wallet_id !== id && t.to_wallet_id !== id
        ),
      }));
      await applyChanges({
        remove: {
          wallets: [id],
          transactions: removedTxIds,
        },
      });
    },
    [data.transactions]
  );

  const addCategory = useCallback(
    async (name: string, type: CategoryType, color: string) => {
      const iso = new Date().toISOString();
      const cat: Category = {
        id: generateId("c"),
        name,
        type,
        color,
        icon: "tag",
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
    async (id: string, patch: { name?: string; color?: string }) => {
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

  const updateCurrency = useCallback(async (nextCurrency: CurrencyCode) => {
    const nextSettings: Settings = { currency: nextCurrency };
    setData((curr) => ({ ...curr, settings: nextSettings }));
    await applyChanges({ settings: nextSettings });
  }, []);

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

      const WALLET_PALETTE = [
        "#10b981",
        "#3b82f6",
        "#06b6d4",
        "#a855f7",
        "#f97316",
        "#ec4899",
      ];
      const walletByName = new Map(
        data.wallets.map((w) => [w.name.trim().toLowerCase(), w.id])
      );
      const catByKey = new Map(
        data.categories.map((c) => [`${c.type}:${c.name.trim().toLowerCase()}`, c.id])
      );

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
          !missingCategories.some((c) => `${c.type}:${c.name.toLowerCase()}` === key)
        ) {
          missingCategories.push({ name: r.categoryName.trim(), type: catType });
        }
      }

      const iso = new Date().toISOString();
      const newWallets: WalletRecord[] = missingWalletNames.map((name, idx) => {
        const id = generateId("w");
        const wType = inferWalletType(name);
        walletByName.set(name.toLowerCase(), id);
        return {
          id,
          name,
          type: wType,
          opening_balance: 0,
          color: WALLET_PALETTE[(data.wallets.length + idx) % WALLET_PALETTE.length],
          icon: wType,
          is_archived: false,
          include_in_net_worth: true,
          created_at: iso,
          updated_at: iso,
        };
      });

      const newCats: Category[] = missingCategories.map((c) => {
        const id = generateId("c");
        catByKey.set(`${c.type}:${c.name.toLowerCase()}`, id);
        return {
          id,
          name: c.name,
          type: c.type,
          color: c.type === "income" ? "#10b981" : "#f97316",
          icon: "tag",
          created_at: iso,
          updated_at: iso,
        };
      });

      const allWallets = [...data.wallets, ...newWallets];
      const fallbackWalletId = allWallets[0]?.id;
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

        return {
          id: generateId("t"),
          type: row.type,
          amount: roundMoney(row.amount, currency),
          wallet_id: walletId,
          to_wallet_id: toWalletId,
          category_id: categoryId,
          note: row.note,
          date: row.date,
          created_at: iso,
          updated_at: iso,
        };
      });

      setData((curr) => ({
        ...curr,
        wallets: [...curr.wallets, ...newWallets],
        categories: sortCategories([...curr.categories, ...newCats]),
        transactions: sortTransactions([...newTxs, ...curr.transactions]),
      }));

      await applyChanges({
        put: {
          wallets: newWallets,
          categories: newCats,
          transactions: newTxs,
        },
      });

      return newTxs.length;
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
      const iso = new Date().toISOString();
      const snapshotJson = buildBackup(data, iso);
      const snapshotEntry: LastResetBackup = { savedAt: iso, json: snapshotJson };
      await setLastResetBackup(snapshotEntry);
      setLastResetBackupState(snapshotEntry);
      await saveSilently(
        `dompet-pre-restore-${fileStamp(new Date(iso))}.json`,
        snapshotJson,
        "application/json"
      );

      await replaceAll(parsed);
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
    const iso = new Date().toISOString();
    const backupJson = buildBackup(data, iso);
    const snapshotEntry: LastResetBackup = { savedAt: iso, json: backupJson };
    await setLastResetBackup(snapshotEntry);
    setLastResetBackupState(snapshotEntry);

    await saveSilently(
      `dompet-pre-reset-${fileStamp(new Date(iso))}.json`,
      backupJson,
      "application/json"
    );

    const cleared: FinanceData = {
      settings: data.settings,
      wallets: [],
      categories: data.categories,
      transactions: [],
      budgets: [],
    };
    await replaceAll(cleared);
    setData(cleared);
  }, [data]);

  return (
    <FinanceContext.Provider
      value={{
        settings: data.settings,
        wallets,
        walletRecords: data.wallets,
        categories: data.categories,
        transactions: data.transactions,
        budgets: data.budgets,
        loading,
        currency,
        quickAddOpen,
        setQuickAddOpen,
        lastResetBackup,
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
        resetAllData,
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
