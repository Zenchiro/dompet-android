// Local IndexedDB storage (Dexie). The full dataset is loaded into memory once at startup;
// afterwards every mutation persists only the rows it touched.
import Dexie, { type Table } from "dexie";
import type { Budget, Category, FinanceData, Settings, Transaction, WalletRecord } from "./types";

export interface MetaRow {
  key: string;
  value: unknown;
}

export interface LastResetBackup {
  savedAt: string;
  json: string;
}

class DompetDB extends Dexie {
  wallets!: Table<WalletRecord, string>;
  categories!: Table<Category, string>;
  transactions!: Table<Transaction, string>;
  budgets!: Table<Budget, string>;
  meta!: Table<MetaRow, string>;

  constructor() {
    super("dompet");
    this.version(1).stores({
      wallets: "id",
      categories: "id",
      transactions: "id, date, wallet_id, to_wallet_id, category_id",
      budgets: "id, &[category_id+month]",
      meta: "key",
    });
  }
}

let instance: DompetDB | null = null;

/** Lazily created so nothing touches IndexedDB during static prerender. */
export function getDb(): DompetDB {
  if (!instance) instance = new DompetDB();
  return instance;
}

export type TableName = "wallets" | "categories" | "transactions" | "budgets";

export async function loadAll(): Promise<FinanceData | null> {
  const db = getDb();
  const [settingsRow, wallets, categories, transactions, budgets] = await Promise.all([
    db.meta.get("settings"),
    db.wallets.toArray(),
    db.categories.toArray(),
    db.transactions.toArray(),
    db.budgets.toArray(),
  ]);
  if (!settingsRow) return null; // first launch
  return {
    settings: settingsRow.value as Settings,
    wallets,
    categories,
    transactions,
    budgets,
  };
}

/** Replace the entire dataset atomically (first launch seed, restore). */
export async function replaceAll(data: FinanceData): Promise<void> {
  const db = getDb();
  await db.transaction("rw", [db.wallets, db.categories, db.transactions, db.budgets, db.meta], async () => {
    await Promise.all([db.wallets.clear(), db.categories.clear(), db.transactions.clear(), db.budgets.clear()]);
    await Promise.all([
      db.wallets.bulkPut(data.wallets),
      db.categories.bulkPut(data.categories),
      db.transactions.bulkPut(data.transactions),
      db.budgets.bulkPut(data.budgets),
      db.meta.put({ key: "settings", value: data.settings }),
    ]);
  });
}

export interface ChangeSet {
  put?: Partial<{
    wallets: WalletRecord[];
    categories: Category[];
    transactions: Transaction[];
    budgets: Budget[];
  }>;
  remove?: Partial<Record<TableName, string[]>>;
  settings?: Settings;
}

/** Persist a set of row-level changes in a single IndexedDB transaction. */
export async function applyChanges(changes: ChangeSet): Promise<void> {
  const db = getDb();
  await db.transaction("rw", [db.wallets, db.categories, db.transactions, db.budgets, db.meta], async () => {
    const ops: Promise<unknown>[] = [];
    const tables: TableName[] = ["wallets", "categories", "transactions", "budgets"];
    for (const name of tables) {
      const ids = changes.remove?.[name];
      if (ids && ids.length) ops.push((db[name] as Table<{ id: string }, string>).bulkDelete(ids));
    }
    await Promise.all(ops);
    const puts: Promise<unknown>[] = [];
    for (const name of tables) {
      const rows = changes.put?.[name];
      if (rows && rows.length) puts.push((db[name] as Table<{ id: string }, string>).bulkPut(rows));
    }
    if (changes.settings) puts.push(db.meta.put({ key: "settings", value: changes.settings }));
    await Promise.all(puts);
  });
}

export async function getLastResetBackup(): Promise<LastResetBackup | null> {
  const row = await getDb().meta.get("lastResetBackup");
  return (row?.value as LastResetBackup | undefined) ?? null;
}

export async function setLastResetBackup(value: LastResetBackup): Promise<void> {
  await getDb().meta.put({ key: "lastResetBackup", value });
}
