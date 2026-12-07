import type { Category, FinanceState, Transaction, TransactionType, Wallet } from "./types";

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportTransactionsToCsv(
  transactions: Transaction[],
  wallets: Wallet[],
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

export function exportStateToJson(state: FinanceState): string {
  return JSON.stringify(
    {
      exported_at: new Date().toISOString(),
      app: "Dompet",
      ...state,
    },
    null,
    2
  );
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

export function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
