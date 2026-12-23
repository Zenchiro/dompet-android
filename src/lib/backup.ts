// Backup format, validation, and first-launch seed. Pure (no browser APIs) so it can be
// unit-tested with `node --test`.
import type {
  Budget,
  Category,
  CategoryType,
  CurrencyCode,
  FinanceData,
  Transaction,
  TransactionType,
  WalletRecord,
  WalletType,
} from "./types.ts";
import { DEFAULT_BUDGET_MONTH, TOTAL_BUDGET_CATEGORY_ID } from "./types.ts";
import { computeTransactionDeltas, roundMoney } from "./finance-math.ts";
import { normalizeMonthStartDay } from "./billing-cycle.ts";
import {
  DEFAULT_THEME_ACCENT,
  DEFAULT_THEME_MODE,
  isThemeAccent,
  isThemeMode,
} from "./theme.ts";

export const BACKUP_FORMAT = 2;

const CURRENCY_CODES: CurrencyCode[] = ["IDR", "USD", "EUR", "SGD", "MYR", "GBP", "JPY", "AUD"];
const WALLET_TYPES: WalletType[] = ["cash", "bank", "ewallet", "credit", "investment"];
const TX_TYPES: TransactionType[] = ["income", "expense", "transfer"];

export function generateId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

const DEFAULT_CATEGORIES: Array<{ name: string; type: CategoryType; color: string; icon: string }> = [
  { name: "Salary", type: "income", color: "#10b981", icon: "briefcase" },
  { name: "Freelance", type: "income", color: "#06b6d4", icon: "laptop" },
  { name: "Investments", type: "income", color: "#8b5cf6", icon: "trending-up" },
  { name: "Food & Dining", type: "expense", color: "#f97316", icon: "utensils" },
  { name: "Transport", type: "expense", color: "#3b82f6", icon: "car" },
  { name: "Housing & Bills", type: "expense", color: "#ec4899", icon: "home" },
  { name: "Shopping", type: "expense", color: "#a855f7", icon: "shopping-bag" },
  { name: "Health", type: "expense", color: "#ef4444", icon: "heart-pulse" },
  { name: "Entertainment", type: "expense", color: "#eab308", icon: "gamepad-2" },
];

export function defaultCategories(iso: string): Category[] {
  return DEFAULT_CATEGORIES.map((c) => ({
    id: generateId("c"),
    ...c,
    created_at: iso,
    updated_at: iso,
  }));
}

/** First-launch data: default categories + "Cash" and "Main Bank" wallets at 0. */
export function defaultSeed(now: string = new Date().toISOString()): FinanceData {
  const wallet = (name: string, type: WalletType, color: string, icon: string): WalletRecord => ({
    id: generateId("w"),
    name,
    type,
    opening_balance: 0,
    color,
    icon,
    is_archived: false,
    include_in_net_worth: true,
    created_at: now,
    updated_at: now,
  });
  return {
    settings: { currency: "IDR" },
    wallets: [
      wallet("Cash", "cash", "#10b981", "banknote"),
      wallet("Main Bank", "bank", "#3b82f6", "landmark"),
    ],
    categories: defaultCategories(now),
    transactions: [],
    budgets: [],
  };
}

export function buildBackup(data: FinanceData, now: string = new Date().toISOString()): string {
  return JSON.stringify({
    app: "Dompet",
    format: BACKUP_FORMAT,
    exported_at: now,
    settings: data.settings,
    wallets: data.wallets,
    categories: data.categories,
    transactions: data.transactions,
    budgets: data.budgets,
  });
}

const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);
const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Parse & validate a backup file. Supports:
 * - format 2 (local, `opening_balance`)
 * - legacy v1 exports from the old cloud/demo app (stored `balance`, `profile.currency`)
 * Invalid rows and rows referencing missing wallets/categories are dropped or detached.
 */
export function parseBackup(jsonText: string, now: string = new Date().toISOString()): FinanceData {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch {
    throw new Error("Backup file is not valid JSON.");
  }
  if (
    !isRecord(raw) ||
    !Array.isArray(raw.wallets) ||
    !Array.isArray(raw.categories) ||
    !Array.isArray(raw.transactions)
  ) {
    throw new Error("Invalid Dompet JSON backup file.");
  }

  const legacy = raw.format !== BACKUP_FORMAT;
  const settingsSrc = isRecord(raw.settings) ? raw.settings : isRecord(raw.profile) ? raw.profile : {};
  const currency: CurrencyCode = CURRENCY_CODES.includes(settingsSrc.currency as CurrencyCode)
    ? (settingsSrc.currency as CurrencyCode)
    : "IDR";
  const subCurrencies: Partial<Record<CurrencyCode, number>> = {};
  if (isRecord(settingsSrc.sub_currencies)) {
    for (const [k, v] of Object.entries(settingsSrc.sub_currencies)) {
      if (CURRENCY_CODES.includes(k as CurrencyCode) && k !== currency && Number.isFinite(Number(v)) && Number(v) > 0) {
        subCurrencies[k as CurrencyCode] = roundMoney(Number(v), currency);
      }
    }
  }

  const categories: Category[] = (raw.categories as unknown[])
    .filter(isRecord)
    .filter((c) => str(c.id) && str(c.name) && (c.type === "income" || c.type === "expense"))
    .map((c) => ({
      id: str(c.id),
      name: str(c.name),
      type: c.type as CategoryType,
      color: str(c.color, c.type === "income" ? "#10b981" : "#f97316"),
      icon: str(c.icon, "tag"),
      created_at: str(c.created_at, now),
      updated_at: str(c.updated_at, str(c.created_at, now)),
    }));
  const categoryIds = new Set(categories.map((c) => c.id));

  const walletRows = (raw.wallets as unknown[]).filter(isRecord).filter((w) => str(w.id) && str(w.name));
  const walletIds = new Set(walletRows.map((w) => str(w.id)));

  const transactions: Transaction[] = (raw.transactions as unknown[])
    .filter(isRecord)
    .filter(
      (t) =>
        str(t.id) &&
        TX_TYPES.includes(t.type as TransactionType) &&
        walletIds.has(str(t.wallet_id)) &&
        Number(t.amount) > 0 &&
        /^\d{4}-\d{2}-\d{2}/.test(str(t.date))
    )
    .map((t) => {
      const type = t.type as TransactionType;
      const toWallet = str(t.to_wallet_id);
      const cat = str(t.category_id);
      const nativeCur = CURRENCY_CODES.includes(t.native_currency as CurrencyCode)
        ? (t.native_currency as CurrencyCode)
        : undefined;
      const nativeAmt =
        nativeCur && Number.isFinite(Number(t.native_amount)) && Number(t.native_amount) > 0
          ? roundMoney(Number(t.native_amount), nativeCur)
          : undefined;
      return {
        id: str(t.id),
        type,
        amount: roundMoney(Number(t.amount), currency),
        wallet_id: str(t.wallet_id),
        to_wallet_id: type === "transfer" && walletIds.has(toWallet) ? toWallet : null,
        category_id: type !== "transfer" && categoryIds.has(cat) ? cat : null,
        note: str(t.note),
        date: str(t.date).slice(0, 10),
        ...(t.exclude_from_stats === true ? { exclude_from_stats: true } : {}),
        ...(nativeAmt !== undefined && nativeCur
          ? { native_amount: nativeAmt, native_currency: nativeCur }
          : {}),
        created_at: str(t.created_at, now),
        updated_at: str(t.updated_at, str(t.created_at, now)),
      };
    });

  // Legacy files store the *current* balance; convert to an opening balance so the
  // derived balance (opening + Σtx) reproduces the same number.
  const deltas = legacy ? computeTransactionDeltas(transactions) : new Map<string, number>();

  const wallets: WalletRecord[] = walletRows.map((w) => {
    const id = str(w.id);
    const type = WALLET_TYPES.includes(w.type as WalletType) ? (w.type as WalletType) : "bank";
    const opening = legacy
      ? Number(w.balance ?? 0) - (deltas.get(id) ?? 0)
      : Number(w.opening_balance ?? 0);
    const walletCurrency = CURRENCY_CODES.includes(w.currency as CurrencyCode)
      ? (w.currency as CurrencyCode)
      : undefined;
    const orderSeq =
      typeof w.order_seq === "number" && Number.isFinite(w.order_seq) ? w.order_seq : undefined;
    const nativeOpening =
      walletCurrency &&
      walletCurrency !== currency &&
      typeof w.native_opening_balance === "number" &&
      Number.isFinite(w.native_opening_balance)
        ? roundMoney(w.native_opening_balance, walletCurrency)
        : undefined;
    return {
      id,
      name: str(w.name),
      type,
      opening_balance: roundMoney(opening, currency),
      ...(nativeOpening !== undefined ? { native_opening_balance: nativeOpening } : {}),
      color: str(w.color, "#10b981"),
      icon: str(w.icon, type),
      is_archived: w.is_archived === true,
      include_in_net_worth: w.include_in_net_worth !== false,
      ...(orderSeq !== undefined ? { order_seq: orderSeq } : {}),
      ...(walletCurrency ? { currency: walletCurrency } : {}),
      created_at: str(w.created_at, now),
      updated_at: str(w.updated_at, str(w.created_at, now)),
    };
  });

  const seenBudgetKeys = new Set<string>();
  const budgets: Budget[] = (Array.isArray(raw.budgets) ? (raw.budgets as unknown[]) : [])
    .filter(isRecord)
    .filter(
      (b) =>
        str(b.id) &&
        (str(b.category_id) === TOTAL_BUDGET_CATEGORY_ID || categoryIds.has(str(b.category_id))) &&
        (str(b.month) === DEFAULT_BUDGET_MONTH || /^\d{4}-\d{2}$/.test(str(b.month))) &&
        Number(b.amount) > 0
    )
    .filter((b) => {
      const key = `${str(b.category_id)}|${str(b.month)}`;
      if (seenBudgetKeys.has(key)) return false;
      seenBudgetKeys.add(key);
      return true;
    })
    .map((b) => ({
      id: str(b.id),
      category_id: str(b.category_id),
      amount: roundMoney(Number(b.amount), currency),
      month: str(b.month),
      created_at: str(b.created_at, now),
      updated_at: str(b.updated_at, str(b.created_at, now)),
    }));

  const monthStartDay =
    typeof settingsSrc.month_start_day === "number"
      ? normalizeMonthStartDay(settingsSrc.month_start_day)
      : undefined;
  const hideNetWorth =
    typeof settingsSrc.hide_net_worth === "boolean"
      ? settingsSrc.hide_net_worth
      : undefined;
  const themeMode = isThemeMode(settingsSrc.theme_mode)
    ? settingsSrc.theme_mode
    : undefined;
  const themeAccent = isThemeAccent(settingsSrc.theme_accent)
    ? settingsSrc.theme_accent
    : undefined;

  return {
    settings: {
      currency,
      ...(Object.keys(subCurrencies).length > 0 ? { sub_currencies: subCurrencies } : {}),
      ...(monthStartDay && monthStartDay !== 1 ? { month_start_day: monthStartDay } : {}),
      ...(hideNetWorth ? { hide_net_worth: true } : {}),
      ...(themeMode && themeMode !== DEFAULT_THEME_MODE ? { theme_mode: themeMode } : {}),
      ...(themeAccent && themeAccent !== DEFAULT_THEME_ACCENT
        ? { theme_accent: themeAccent }
        : {}),
    },
    wallets,
    categories,
    transactions,
    budgets,
  };
}
