export type WalletType = "cash" | "bank" | "ewallet" | "credit";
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

/** App-wide preferences (replaces the old cloud `Profile`). */
export interface Settings {
  currency: CurrencyCode;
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
  color: string;
  icon: string;
  is_archived: boolean;
  include_in_net_worth: boolean;
  created_at: string;
  updated_at: string;
}

/** Wallet as exposed to the UI: the persisted record plus its derived balance. */
export interface Wallet extends WalletRecord {
  balance: number;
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
  created_at: string;
  updated_at: string;
}

export interface Budget {
  id: string;
  category_id: string;
  amount: number;
  month: string; // YYYY-MM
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
