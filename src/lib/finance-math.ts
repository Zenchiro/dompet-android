// Pure money & budget helpers. No browser imports so they can be unit-tested with `node --test`.
import type { Budget, CurrencyCode } from "./types.ts";
import { DEFAULT_BUDGET_MONTH, TOTAL_BUDGET_CATEGORY_ID } from "./types.ts";

/** Currencies without minor units. Everything else uses 2 decimals. */
const ZERO_DECIMAL = new Set(["IDR", "JPY"]);

export function currencyDecimals(currency: string): number {
  return ZERO_DECIMAL.has(currency) ? 0 : 2;
}

/** Round a money value to the currency's decimals (avoids float drift such as 0.1 + 0.2). */
export function roundMoney(value: number, currency: string): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** currencyDecimals(currency);
  const rounded = Math.round((value + Number.EPSILON * Math.sign(value)) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/** Sum an iterable of amounts and round to the currency's decimals. */
export function sumMoney(values: Iterable<number>, currency: string): number {
  let total = 0;
  for (const v of values) {
    total += Number(v) || 0;
  }
  return roundMoney(total, currency);
}

interface BalanceTx {
  type: "income" | "expense" | "transfer";
  amount: number;
  wallet_id: string;
  to_wallet_id: string | null;
  native_amount?: number;
  native_currency?: CurrencyCode;
}

/**
 * Net effect of transactions per wallet (excluding opening balances).
 * income: +amount on wallet; expense: -amount on wallet;
 * transfer: -amount on source wallet, +amount on destination wallet.
 */
export function computeTransactionDeltas(transactions: readonly BalanceTx[]): Map<string, number> {
  const deltas = new Map<string, number>();
  const add = (id: string, v: number) => deltas.set(id, (deltas.get(id) ?? 0) + v);
  for (const t of transactions) {
    const amt = Number(t.amount) || 0;
    if (t.type === "income") add(t.wallet_id, amt);
    else if (t.type === "expense") add(t.wallet_id, -amt);
    else if (t.type === "transfer") {
      add(t.wallet_id, -amt);
      if (t.to_wallet_id) add(t.to_wallet_id, amt);
    }
  }
  return deltas;
}

/** Current balance per wallet = opening_balance + Σ transaction effects, rounded.
 * For foreign-currency wallets with a configured Sub Currency rate, converts `native_balance * rate`
 * so updating the Sub Currency rate immediately updates wallet IDR valuation & Total Net Worth. */
export function computeBalances(
  wallets: readonly { id: string; opening_balance: number; currency?: CurrencyCode }[],
  transactions: readonly BalanceTx[],
  currency: string,
  subCurrencies?: Partial<Record<CurrencyCode, number>>,
  nativeBalances?: Map<string, number>
): Map<string, number> {
  const deltas = computeTransactionDeltas(transactions);
  const balances = new Map<string, number>();
  for (const w of wallets) {
    const rate = w.currency && w.currency !== currency ? subCurrencies?.[w.currency] : undefined;
    if (rate && rate > 0 && nativeBalances?.has(w.id)) {
      balances.set(w.id, roundMoney((nativeBalances.get(w.id) ?? 0) * rate, currency));
    } else {
      balances.set(w.id, roundMoney((Number(w.opening_balance) || 0) + (deltas.get(w.id) ?? 0), currency));
    }
  }
  return balances;
}

/**
 * Native-currency balance per foreign-currency wallet, derived from
 * `native_opening_balance + Σ(native_amount)` on transactions matching that wallet's currency.
 */
export function computeNativeBalances(
  wallets: readonly { id: string; currency?: CurrencyCode; native_opening_balance?: number }[],
  transactions: readonly BalanceTx[],
  primaryCurrency: CurrencyCode
): Map<string, number> {
  const walletCur = new Map<string, CurrencyCode>();
  const deltas = new Map<string, number>();
  for (const w of wallets) {
    if (w.currency && w.currency !== primaryCurrency) {
      walletCur.set(w.id, w.currency);
      deltas.set(w.id, Number(w.native_opening_balance) || 0);
    }
  }
  const add = (id: string, v: number) => deltas.set(id, (deltas.get(id) ?? 0) + v);
  for (const t of transactions) {
    if (t.native_amount === undefined || !t.native_currency) continue;
    const amt = Number(t.native_amount) || 0;
    if (t.type === "income" && walletCur.get(t.wallet_id) === t.native_currency) {
      add(t.wallet_id, amt);
    } else if (t.type === "expense" && walletCur.get(t.wallet_id) === t.native_currency) {
      add(t.wallet_id, -amt);
    } else if (t.type === "transfer") {
      if (walletCur.get(t.wallet_id) === t.native_currency) add(t.wallet_id, -amt);
      if (t.to_wallet_id && walletCur.get(t.to_wallet_id) === t.native_currency) {
        add(t.to_wallet_id, amt);
      }
    }
  }
  const result = new Map<string, number>();
  for (const [id, cur] of walletCur) {
    result.set(id, roundMoney(deltas.get(id) ?? 0, cur));
  }
  return result;
}

/**
 * When the user types a new "current balance" for a wallet, keep all transactions intact
 * and move the difference into the opening balance.
 */
export function openingBalanceForTarget(
  targetBalance: number,
  walletId: string,
  transactions: readonly BalanceTx[],
  currency: string
): number {
  const delta = computeTransactionDeltas(transactions).get(walletId) ?? 0;
  return roundMoney(targetBalance - delta, currency);
}

/**
 * Resolve effective budgets for a given `YYYY-MM` month:
 * - Explicit `month === targetMonth` rows override `month === "default"` rows per category_id.
 * - Separates the optional overall monthly cap (`category_id === "__total__"`) from category budgets.
 */
export function resolveMonthBudgets(
  budgets: readonly Budget[],
  targetMonth: string
): { categoryBudgets: Budget[]; totalBudget: Budget | null } {
  if (!targetMonth) return { categoryBudgets: [], totalBudget: null };
  const byCat = new Map<string, Budget>();
  for (const b of budgets) {
    if (b.month === DEFAULT_BUDGET_MONTH) {
      byCat.set(b.category_id, b);
    }
  }
  for (const b of budgets) {
    if (b.month === targetMonth) {
      byCat.set(b.category_id, b);
    }
  }
  const totalBudget = byCat.get(TOTAL_BUDGET_CATEGORY_ID) ?? null;
  byCat.delete(TOTAL_BUDGET_CATEGORY_ID);
  return {
    categoryBudgets: Array.from(byCat.values()),
    totalBudget,
  };
}
