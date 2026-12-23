import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  computeBalances,
  computeNativeBalances,
  openingBalanceForTarget,
  resolveMonthBudgets,
  roundMoney,
  sumMoney,
} from "../finance-math.ts";
import { DEFAULT_BUDGET_MONTH, TOTAL_BUDGET_CATEGORY_ID } from "../types.ts";
import { buildBackup, defaultSeed, parseBackup } from "../backup.ts";
import { buildCsvImportBatch, inferWalletType, parseTransactionsCsv } from "../csv.ts";
import { suggestNotes } from "../note-suggestions.ts";
import {
  getCurrentCycleMonth,
  getCycleRange,
  isDateInCycle,
  LAST_DAY_OF_MONTH,
} from "../billing-cycle.ts";

describe("roundMoney & sumMoney", () => {
  it("rounds IDR and JPY to 0 decimals and USD to 2 decimals", () => {
    assert.equal(roundMoney(1250.6, "IDR"), 1251);
    assert.equal(roundMoney(99.4, "JPY"), 99);
    assert.equal(roundMoney(0.1 + 0.2, "USD"), 0.3);
    assert.equal(Object.is(roundMoney(-0.001, "USD"), -0), false);
    assert.equal(sumMoney([0.1, 0.2, 0.3], "USD"), 0.6);
  });
});

describe("resolveMonthBudgets", () => {
  it("applies default templates, overrides with YYYY-MM, and separates __total__", () => {
    const budgets = [
      { id: "b1", category_id: "c1", amount: 1000, month: DEFAULT_BUDGET_MONTH, created_at: "", updated_at: "" },
      { id: "b2", category_id: "c2", amount: 500, month: DEFAULT_BUDGET_MONTH, created_at: "", updated_at: "" },
      { id: "b3", category_id: "c1", amount: 1500, month: "2026-12", created_at: "", updated_at: "" },
      { id: "b4", category_id: TOTAL_BUDGET_CATEGORY_ID, amount: 3000, month: DEFAULT_BUDGET_MONTH, created_at: "", updated_at: "" },
    ];
    const dec = resolveMonthBudgets(budgets, "2026-12");
    assert.equal(dec.totalBudget?.amount, 3000);
    assert.equal(dec.categoryBudgets.length, 2);
    assert.equal(dec.categoryBudgets.find((b) => b.category_id === "c1")?.amount, 1500);
    assert.equal(dec.categoryBudgets.find((b) => b.category_id === "c2")?.amount, 500);
  });
});

describe("computeNativeBalances", () => {
  it("tracks foreign-currency wallet native balances including native_opening_balance", () => {
    const wallets = [
      { id: "w-idr", currency: undefined },
      { id: "w-usd", currency: "USD" as const, native_opening_balance: 25 },
    ];
    const txs = [
      { type: "income" as const, amount: 300000, wallet_id: "w-usd", to_wallet_id: null, native_amount: 20, native_currency: "USD" as const },
      { type: "expense" as const, amount: 150000, wallet_id: "w-usd", to_wallet_id: null, native_amount: 9.5, native_currency: "USD" as const },
    ];
    const native = computeNativeBalances(wallets, txs, "IDR");
    assert.equal(native.has("w-idr"), false);
    assert.equal(native.get("w-usd"), 35.5);

    const primary = computeBalances(
      [
        { id: "w-idr", opening_balance: 1000 },
        { id: "w-usd", opening_balance: 0, currency: "USD" as const },
      ],
      txs,
      "IDR",
      { USD: 16000 },
      native
    );
    assert.equal(primary.get("w-usd"), 568000); // 35.5 * 16000
  });
});

describe("computeBalances & openingBalanceForTarget", () => {
  const wallets = [
    { id: "w1", opening_balance: 1000 },
    { id: "w2", opening_balance: 500 },
  ];
  const txs = [
    { type: "income" as const, amount: 250, wallet_id: "w1", to_wallet_id: null },
    { type: "expense" as const, amount: 100, wallet_id: "w1", to_wallet_id: null },
    { type: "transfer" as const, amount: 200, wallet_id: "w1", to_wallet_id: "w2" },
  ];

  it("derives balances accurately from opening_balance + transactions", () => {
    const balances = computeBalances(wallets, txs, "IDR");
    assert.equal(balances.get("w1"), 950); // 1000 + 250 - 100 - 200
    assert.equal(balances.get("w2"), 700); // 500 + 200
  });

  it("adjusts opening_balance when user edits current balance", () => {
    const newOpening = openingBalanceForTarget(1200, "w1", txs, "IDR");
    assert.equal(newOpening, 1250); // target 1200 - delta (-50) = 1250
    const updated = computeBalances([{ id: "w1", opening_balance: newOpening }], txs, "IDR");
    assert.equal(updated.get("w1"), 1200);
  });
});

describe("backup & restore", () => {
  it("round-trips format v2 backup", () => {
    const seed = defaultSeed("2026-12-09T00:00:00.000Z");
    const json = buildBackup(seed, "2026-12-09T00:00:00.000Z");
    const parsed = parseBackup(json);
    assert.equal(parsed.settings.currency, "IDR");
    assert.equal(parsed.wallets.length, 2);
    assert.equal(parsed.categories.length, 9);
  });

  it("converts legacy v1 stored balances into opening_balance and drops broken refs", () => {
    const legacy = JSON.stringify({
      app: "Dompet",
      profile: { currency: "USD" },
      wallets: [{ id: "w1", name: "Bank", type: "bank", balance: 150.25 }],
      categories: [{ id: "c1", name: "Food", type: "expense" }],
      transactions: [
        { id: "t1", type: "expense", amount: 25.5, wallet_id: "w1", category_id: "c1", date: "2026-12-01" },
        { id: "t2", type: "expense", amount: 10, wallet_id: "missing-wallet", category_id: "c1", date: "2026-12-01" },
      ],
      budgets: [
        { id: "b1", category_id: "c1", month: "2026-12", amount: 200 },
        { id: "b2", category_id: "missing-cat", month: "2026-12", amount: 100 },
      ],
    });
    const parsed = parseBackup(legacy);
    assert.equal(parsed.settings.currency, "USD");
    assert.equal(parsed.transactions.length, 1);
    assert.equal(parsed.budgets.length, 1);
    // opening = 150.25 - (-25.5) = 175.75; derived = 175.75 - 25.5 = 150.25
    assert.equal(parsed.wallets[0].opening_balance, 175.75);
    const derived = computeBalances(parsed.wallets, parsed.transactions, parsed.settings.currency);
    assert.equal(derived.get("w1"), 150.25);
  });

  it("rejects invalid JSON", () => {
    assert.throws(() => parseBackup("{not-json"), /not valid JSON/i);
  });
});

describe("CSV import", () => {
  it("parses money-manager-import.csv if present", () => {
    const csvPath = path.join(process.cwd(), "money-manager-import.csv");
    if (!fs.existsSync(csvPath)) return;
    const rows = parseTransactionsCsv(fs.readFileSync(csvPath, "utf8"));
    assert.ok(rows.length > 1000, `expected >1000 rows, got ${rows.length}`);
  });

  it("auto-creates missing wallets (including investment) & categories, reuses existing case-insensitively, and flags Balance Adjustment", () => {
    const seed = defaultSeed("2026-12-09T00:00:00.000Z");
    const rows = parseTransactionsCsv(
      [
        "date,type,amount,wallet,to_wallet,category,note",
        "2026-12-10,expense,25000,cash,,Food & Dining,Lunch",
        "2026-12-11,income,500000,Bibit Reksa,,Dividends,Monthly yield",
        "2026-12-12,expense,12000,Main Bank,,Balance Adjustment,Reconcile",
      ].join("\n")
    );
    const batch = buildCsvImportBatch({
      rows,
      existingWallets: seed.wallets,
      existingCategories: seed.categories,
      currency: "IDR",
      iso: "2026-12-12T00:00:00.000Z",
      resolveCategoryIcon: (name) => `icon-${name.toLowerCase()}`,
    });

    assert.equal(inferWalletType("Bibit Reksa"), "investment");
    assert.equal(batch.newWallets.length, 1);
    assert.equal(batch.newWallets[0].name, "Bibit Reksa");
    assert.equal(batch.newWallets[0].type, "investment");

    assert.equal(batch.newCategories.length, 2);
    assert.equal(batch.newCategories[0].name, "Dividends");
    assert.equal(batch.newCategories[0].icon, "icon-dividends");

    assert.equal(batch.newTransactions.length, 3);
    assert.equal(batch.newTransactions[0].wallet_id, seed.wallets[0].id);
    assert.equal(batch.newTransactions[0].exclude_from_stats, undefined);
    assert.equal(batch.newTransactions[2].exclude_from_stats, true);
  });
});

describe("suggestNotes", () => {
  const mk = (
    id: string,
    note: string,
    opts: { type?: "income" | "expense" | "transfer"; category_id?: string | null; date?: string; exclude_from_stats?: boolean } = {}
  ) => ({
    id,
    type: opts.type ?? ("expense" as const),
    amount: 10000,
    wallet_id: "w1",
    to_wallet_id: null,
    category_id: opts.category_id ?? "c-food",
    note,
    date: opts.date ?? "2026-12-01",
    exclude_from_stats: opts.exclude_from_stats,
    created_at: `${opts.date ?? "2026-12-01"}T10:00:00.000Z`,
    updated_at: `${opts.date ?? "2026-12-01"}T10:00:00.000Z`,
  });

  const txs = [
    mk("t1", "Jajan", { category_id: "c-food", date: "2026-12-01" }),
    mk("t2", "jajan", { category_id: "c-food", date: "2026-12-05" }),
    mk("t3", "Jaket hoodie", { category_id: "c-shop", date: "2026-12-04" }),
    mk("t4", "Bensin", { category_id: "c-trans", date: "2026-12-06" }),
    mk("t5", "Balance Adjustment", { exclude_from_stats: true, date: "2026-12-07" }),
    mk("t6", "Minum jus", { category_id: "c-food", date: "2026-12-03" }),
  ];

  it("returns empty array when query is empty", () => {
    assert.deepEqual(suggestNotes(txs, { query: "", type: "expense", categoryId: "c-food" }), []);
    assert.deepEqual(suggestNotes(txs, { query: "   ", type: "expense", categoryId: "c-food" }), []);
  });

  it("ranks prefix matches ahead of substring matches, deduplicates case-insensitively, and excludes adjustments", () => {
    assert.deepEqual(
      suggestNotes(txs, { query: "j", type: "expense", categoryId: "c-food" }),
      ["jajan", "Jaket hoodie", "Minum jus"]
    );
    assert.deepEqual(
      suggestNotes(txs, { query: "b", type: "expense", categoryId: "c-trans" }),
      ["Bensin"]
    );
    assert.deepEqual(
      suggestNotes(txs, { query: "jajan", type: "expense", categoryId: "c-food" }),
      []
    );
  });
});

describe("billing-cycle", () => {
  it("handles standard calendar month (startDay = 1)", () => {
    assert.deepEqual(getCycleRange("2026-12", 1), {
      start: "2026-12-01",
      end: "2026-12-31",
    });
    assert.deepEqual(getCycleRange("2027-02", 1), {
      start: "2027-02-01",
      end: "2027-02-28",
    });
    assert.deepEqual(getCycleRange("2028-02", 1), {
      start: "2028-02-01",
      end: "2028-02-29",
    });
  });

  it("handles last day of previous month (startDay = 31) with zero overlap across Feb and year rollover", () => {
    assert.deepEqual(getCycleRange("2026-12", LAST_DAY_OF_MONTH), {
      start: "2026-11-30",
      end: "2026-12-30",
    });
    assert.deepEqual(getCycleRange("2027-01", LAST_DAY_OF_MONTH), {
      start: "2026-12-31",
      end: "2027-01-30",
    });
    assert.deepEqual(getCycleRange("2027-02", LAST_DAY_OF_MONTH), {
      start: "2027-01-31",
      end: "2027-02-27",
    });
    assert.deepEqual(getCycleRange("2027-03", LAST_DAY_OF_MONTH), {
      start: "2027-02-28",
      end: "2027-03-30",
    });
    assert.deepEqual(getCycleRange("2028-03", LAST_DAY_OF_MONTH), {
      start: "2028-02-29",
      end: "2028-03-30",
    });
    assert.equal(getCurrentCycleMonth(new Date(2026, 10, 30), LAST_DAY_OF_MONTH), "2026-12");
    assert.equal(getCurrentCycleMonth(new Date(2026, 11, 31), LAST_DAY_OF_MONTH), "2027-01");
    assert.equal(isDateInCycle("2026-11-30", getCycleRange("2026-12", LAST_DAY_OF_MONTH)), true);
    assert.equal(isDateInCycle("2026-12-31", getCycleRange("2026-12", LAST_DAY_OF_MONTH)), false);
  });

  it("handles mid-month custom start days (25th and 10th)", () => {
    assert.deepEqual(getCycleRange("2026-12", 25), {
      start: "2026-11-25",
      end: "2026-12-24",
    });
    assert.equal(getCurrentCycleMonth(new Date(2026, 10, 25), 25), "2026-12");
    assert.deepEqual(getCycleRange("2026-12", 10), {
      start: "2026-12-10",
      end: "2027-01-09",
    });
    assert.equal(getCurrentCycleMonth(new Date(2026, 11, 5), 10), "2026-11");
  });
});
