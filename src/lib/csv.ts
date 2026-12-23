import { generateId } from "./backup.ts";
import { roundMoney } from "./finance-math.ts";
import type {
  Category,
  CategoryType,
  CurrencyCode,
  Transaction,
  TransactionType,
  WalletRecord,
  WalletType,
} from "./types.ts";

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportTransactionsToCsv(
  transactions: Transaction[],
  wallets: WalletRecord[],
  categories: Category[]
): string {
  const walletMap = new Map(wallets.map((w) => [w.id, w.name]));
  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  const headers = ["date", "type", "amount", "wallet", "to_wallet", "category", "note"];
  const rows = transactions.map((t) => [
    t.date,
    t.type,
    String(t.amount),
    walletMap.get(t.wallet_id) ?? "",
    t.to_wallet_id ? walletMap.get(t.to_wallet_id) ?? "" : "",
    t.category_id ? catMap.get(t.category_id) ?? "" : "",
    t.note ?? "",
  ]);

  return [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(","))
    .join("\n");
}

export interface ParsedCsvRow {
  date: string;
  type: TransactionType;
  amount: number;
  walletName: string;
  toWalletName: string;
  categoryName: string;
  note: string;
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseTransactionsCsv(csvText: string): ParsedCsvRow[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  const header = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idx = (name: string) => header.indexOf(name);

  const dateIdx = idx("date");
  const typeIdx = idx("type");
  const amountIdx = idx("amount");
  const walletIdx = idx("wallet");
  const toWalletIdx = idx("to_wallet");
  const categoryIdx = idx("category");
  const noteIdx = idx("note");

  if (dateIdx === -1 || typeIdx === -1 || amountIdx === -1) {
    throw new Error("CSV must include 'date', 'type', and 'amount' columns.");
  }

  const results: ParsedCsvRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const rawType = (cols[typeIdx] ?? "").toLowerCase();
    if (!["income", "expense", "transfer"].includes(rawType)) continue;

    const amount = Number(cols[amountIdx]);
    if (!Number.isFinite(amount) || amount <= 0) continue;

    const date = cols[dateIdx] || new Date().toISOString().slice(0, 10);

    results.push({
      date: date.slice(0, 10),
      type: rawType as TransactionType,
      amount,
      walletName: walletIdx >= 0 ? cols[walletIdx] ?? "" : "",
      toWalletName: toWalletIdx >= 0 ? cols[toWalletIdx] ?? "" : "",
      categoryName: categoryIdx >= 0 ? cols[categoryIdx] ?? "" : "",
      note: noteIdx >= 0 ? cols[noteIdx] ?? "" : "",
    });
  }

  return results;
}

const WALLET_PALETTE = [
  "#10b981",
  "#3b82f6",
  "#06b6d4",
  "#a855f7",
  "#f97316",
  "#ec4899",
];

export function inferWalletType(name: string): WalletType {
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
  if (
    lower.includes("invest") ||
    lower.includes("saham") ||
    lower.includes("bibit") ||
    lower.includes("reksa") ||
    lower.includes("crypto") ||
    lower.includes("stock") ||
    lower.includes("gold") ||
    lower.includes("emas")
  ) {
    return "investment";
  }
  return "bank";
}

export interface CsvImportBatchResult {
  newWallets: WalletRecord[];
  newCategories: Category[];
  newTransactions: Transaction[];
}

export function buildCsvImportBatch(params: {
  rows: ParsedCsvRow[];
  existingWallets: WalletRecord[];
  existingCategories: Category[];
  currency: CurrencyCode;
  iso?: string;
  resolveCategoryIcon?: (name: string, type: CategoryType) => string;
}): CsvImportBatchResult {
  const {
    rows,
    existingWallets,
    existingCategories,
    currency,
    iso = new Date().toISOString(),
    resolveCategoryIcon,
  } = params;

  const walletByName = new Map(
    existingWallets.map((w) => [w.name.trim().toLowerCase(), w.id])
  );
  const catByKey = new Map(
    existingCategories.map((c) => [`${c.type}:${c.name.trim().toLowerCase()}`, c.id])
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

  const newWallets: WalletRecord[] = missingWalletNames.map((name, idx) => {
    const id = generateId("w");
    const wType = inferWalletType(name);
    walletByName.set(name.toLowerCase(), id);
    return {
      id,
      name,
      type: wType,
      opening_balance: 0,
      color: WALLET_PALETTE[(existingWallets.length + idx) % WALLET_PALETTE.length],
      icon: wType,
      is_archived: false,
      include_in_net_worth: true,
      created_at: iso,
      updated_at: iso,
    };
  });

  const newCategories: Category[] = missingCategories.map((c) => {
    const id = generateId("c");
    catByKey.set(`${c.type}:${c.name.toLowerCase()}`, id);
    return {
      id,
      name: c.name,
      type: c.type,
      color: c.type === "income" ? "#10b981" : "#f97316",
      icon: resolveCategoryIcon ? resolveCategoryIcon(c.name, c.type) : "tag",
      created_at: iso,
      updated_at: iso,
    };
  });

  const allWallets = [...existingWallets, ...newWallets];
  const fallbackWalletId = allWallets[0]?.id;
  if (!fallbackWalletId) {
    throw new Error("Could not determine a wallet for imported transactions.");
  }

  const newTransactions: Transaction[] = rows.map((row) => {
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

    const isAdjustment =
      row.type !== "transfer" &&
      row.categoryName.trim().toLowerCase() === "balance adjustment";

    return {
      id: generateId("t"),
      type: row.type,
      amount: roundMoney(row.amount, currency),
      wallet_id: walletId,
      to_wallet_id: toWalletId,
      category_id: categoryId,
      note: row.note,
      date: row.date,
      ...(isAdjustment ? { exclude_from_stats: true } : {}),
      created_at: iso,
      updated_at: iso,
    };
  });

  return { newWallets, newCategories, newTransactions };
}
