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

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  currency: CurrencyCode;
  created_at: string;
  updated_at: string;
}

export interface Wallet {
  id: string;
  user_id: string;
  name: string;
  type: WalletType;
  balance: number;
  color: string;
  icon: string;
  is_archived: boolean;
  include_in_net_worth?: boolean;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  type: CategoryType;
  color: string;
  icon: string;
  created_at: string;
}

export interface Transaction {
  id: string;
  user_id: string;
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
  user_id: string;
  category_id: string;
  amount: number;
  month: string; // YYYY-MM
  created_at: string;
  updated_at: string;
}

export interface FinanceState {
  profile: Profile | null;
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
}
