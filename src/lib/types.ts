import type { ThemeAccent, ThemeMode } from "./theme.ts";

export type WalletType = "cash" | "bank" | "ewallet" | "credit" | "investment";
export type TransactionType = "income" | "expense" | "transfer";
export type CategoryType = "income" | "expense";

export type CurrencyCode =
  | "IDR"
  | "USD"
  | "EUR"
  | "SGD"
  | "MYR"
  | "GBP"
  | "JPY"
  | "AUD";

/** Special category_id used for an overall monthly spending cap budget. */
export const TOTAL_BUDGET_CATEGORY_ID = "__total__";

/** Special month value used for recurring default monthly budgets. */
export const DEFAULT_BUDGET_MONTH = "default";

/** App-wide preferences (replaces the old cloud `Profile`). */
export interface Settings {
  currency: CurrencyCode;
  sub_currencies?: Partial<Record<CurrencyCode, number>>;
  /** Start day of the monthly cycle: 1 (calendar month), 2..28, or 31 (last day of previous month). */
  month_start_day?: number;
  /** Whether Dashboard Total Net Worth is masked with dots. */
  hide_net_worth?: boolean;
  /** UI base theme mode (default: "light"). */
  theme_mode?: ThemeMode;
  /** UI pastel accent palette (default: "lilac"). */
  theme_accent?: ThemeAccent;
}

/**
 * Persisted wallet record. The current balance is NOT stored; it is derived as
 * `opening_balance + Σ(transactions)` (see `computeBalances` in finance-math.ts).
 */
export interface WalletRecord {
  id: string;
  name: string;
  type: WalletType;
  opening_balance: number;
  native_opening_balance?: number;
  color: string;
  icon: string;
  is_archived: boolean;
  include_in_net_worth: boolean;
  order_seq?: number;
  currency?: CurrencyCode;
  created_at: string;
  updated_at: string;
}

/** Wallet as exposed to the UI: the persisted record plus its derived balance(s). */
export interface Wallet extends WalletRecord {
  balance: number;
  native_balance?: number;
}

export interface Category {
  id: string;
  name: string;
  type: CategoryType;
  color: string;
  icon: string;
  created_at: string;
  updated_at: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  wallet_id: string;
  to_wallet_id: string | null;
  category_id: string | null;
  note: string;
  date: string; // YYYY-MM-DD
  exclude_from_stats?: boolean;
  native_amount?: number;
  native_currency?: CurrencyCode;
  created_at: string;
  updated_at: string;
}

export interface Budget {
  id: string;
  category_id: string; // category ID or TOTAL_BUDGET_CATEGORY_ID ("__total__")
  amount: number;
  month: string; // YYYY-MM or DEFAULT_BUDGET_MONTH ("default")
  created_at: string;
  updated_at: string;
}

/** Everything that is persisted on the device (and in a backup file). */
export interface FinanceData {
  settings: Settings;
  wallets: WalletRecord[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
}
