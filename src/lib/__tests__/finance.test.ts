import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  computeBalances,
  openingBalanceForTarget,
  roundMoney,
} from "../finance-math.ts";
import { buildBackup, defaultSeed, parseBackup } from "../backup.ts";
import { parseTransactionsCsv } from "../csv.ts";

describe("roundMoney", () => {
  it("rounds IDR and JPY to 0 decimals and USD to 2 decimals", () => {
    assert.equal(roundMoney(1250.6, "IDR"), 1251);
    assert.equal(roundMoney(99.4, "JPY"), 99);
    assert.equal(roundMoney(0.1 + 0.2, "USD"), 0.3);
    assert.equal(Object.is(roundMoney(-0.001, "USD"), -0), false);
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
});
