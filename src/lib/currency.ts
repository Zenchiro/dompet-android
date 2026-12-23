import type { CurrencyCode } from "./types";

export interface CurrencyMeta {
  code: CurrencyCode;
  name: string;
  locale: string;
  symbol: string;
  decimals: number;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyMeta> = {
  IDR: {
    code: "IDR",
    name: "Indonesian Rupiah",
    locale: "id-ID",
    symbol: "Rp",
    decimals: 0,
  },
  USD: {
    code: "USD",
    name: "US Dollar",
    locale: "en-US",
    symbol: "$",
    decimals: 2,
  },
  EUR: {
    code: "EUR",
    name: "Euro",
    locale: "de-DE",
    symbol: "€",
    decimals: 2,
  },
  SGD: {
    code: "SGD",
    name: "Singapore Dollar",
    locale: "en-SG",
    symbol: "S$",
    decimals: 2,
  },
  MYR: {
    code: "MYR",
    name: "Malaysian Ringgit",
    locale: "ms-MY",
    symbol: "RM",
    decimals: 2,
  },
  GBP: {
    code: "GBP",
    name: "British Pound",
    locale: "en-GB",
    symbol: "£",
    decimals: 2,
  },
  JPY: {
    code: "JPY",
    name: "Japanese Yen",
    locale: "ja-JP",
    symbol: "¥",
    decimals: 0,
  },
  AUD: {
    code: "AUD",
    name: "Australian Dollar",
    locale: "en-AU",
    symbol: "A$",
    decimals: 2,
  },
};

const formatterCache = new Map<string, Intl.NumberFormat>();

function getFormatter(meta: CurrencyMeta, compact: boolean): Intl.NumberFormat {
  const key = `${meta.code}:${compact ? 1 : 0}`;
  let formatter = formatterCache.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(meta.locale, {
      style: "currency",
      currency: meta.code,
      maximumFractionDigits: compact ? 1 : meta.decimals,
      minimumFractionDigits: compact ? 0 : meta.decimals,
      notation: compact ? "compact" : "standard",
    });
    formatterCache.set(key, formatter);
  }
  return formatter;
}

export function formatCurrency(
  amount: number,
  currency: CurrencyCode = "IDR",
  compact = false
): string {
  const meta = CURRENCIES[currency] ?? CURRENCIES.IDR;
  try {
    return getFormatter(meta, compact).format(amount);
  } catch {
    return `${meta.symbol} ${amount.toLocaleString()}`;
  }
}

export function getCurrencyMeta(currency: CurrencyCode = "IDR"): CurrencyMeta {
  return CURRENCIES[currency] ?? CURRENCIES.IDR;
}
