// Pure money helpers. No imports so they can be unit-tested with `node --test`.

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

interface BalanceTx {
  type: "income" | "expense" | "transfer";
  amount: number;
  wallet_id: string;
  to_wallet_id: string | null;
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

/** Current balance per wallet = opening_balance + Σ transaction effects, rounded. */
export function computeBalances(
  wallets: readonly { id: string; opening_balance: number }[],
  transactions: readonly BalanceTx[],
  currency: string
): Map<string, number> {
  const deltas = computeTransactionDeltas(transactions);
  const balances = new Map<string, number>();
  for (const w of wallets) {
    balances.set(w.id, roundMoney((Number(w.opening_balance) || 0) + (deltas.get(w.id) ?? 0), currency));
  }
  return balances;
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
