"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useFinance } from "@/components/finance-provider";
import { TransactionModal } from "@/components/transaction-modal";
import { formatCurrency } from "@/lib/currency";
import type { Transaction, TransactionType } from "@/lib/types";

export default function TransactionsPage() {
  const {
    transactions,
    wallets,
    categories,
    currency,
    deleteTransaction,
    setQuickAddOpen,
  } = useFinance();

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | TransactionType>("all");
  const [walletFilter, setWalletFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState("");
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const walletMap = useMemo(
    () => new Map(wallets.map((w) => [w.id, w])),
    [wallets]
  );
  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (typeFilter !== "all" && t.type !== typeFilter) return false;
      if (
        walletFilter !== "all" &&
        t.wallet_id !== walletFilter &&
        t.to_wallet_id !== walletFilter
      ) {
        return false;
      }
      if (monthFilter && !t.date.startsWith(monthFilter)) return false;
      if (q) {
        const catName = t.category_id ? categoryMap.get(t.category_id)?.name ?? "" : "";
        const wName = walletMap.get(t.wallet_id)?.name ?? "";
        const match =
          t.note.toLowerCase().includes(q) ||
          catName.toLowerCase().includes(q) ||
          wName.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [transactions, typeFilter, walletFilter, monthFilter, search, categoryMap, walletMap]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of filtered) {
      if (t.type === "income") income += t.amount;
      if (t.type === "expense") expense += t.amount;
    }
    return { income, expense, net: income - expense };
  }, [filtered]);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Ledger</h1>
            <p className="text-sm text-slate-400">
              {filtered.length} transaction{filtered.length === 1 ? "" : "s"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-4 py-2 text-sm transition cursor-pointer"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            New Transaction
          </button>
        </div>

        {/* Filters */}
        <div className="rounded-2xl bg-[#0f1624] border border-slate-800/80 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search note, category, wallet..."
              className="w-full rounded-xl bg-[#090d16] border border-slate-800 pl-9 pr-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as "all" | TransactionType)}
            className="rounded-xl bg-[#090d16] border border-slate-800 px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
          >
            <option value="all">All Types</option>
            <option value="expense">Expense</option>
            <option value="income">Income</option>
            <option value="transfer">Transfer</option>
          </select>

          <select
            value={walletFilter}
            onChange={(e) => setWalletFilter(e.target.value)}
            className="rounded-xl bg-[#090d16] border border-slate-800 px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
          >
            <option value="all">All Wallets</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="flex-1 rounded-xl bg-[#090d16] border border-slate-800 px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
            {monthFilter && (
              <button
                type="button"
                onClick={() => setMonthFilter("")}
                className="rounded-xl bg-slate-800 px-3 py-2 text-xs text-slate-300 hover:bg-slate-700"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Summary Bar */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-[#0f1624] border border-slate-800/80 p-3.5">
            <p className="text-[11px] text-slate-400">Filtered Income</p>
            <p className="text-sm sm:text-base font-bold text-emerald-400 font-mono mt-0.5">
              +{formatCurrency(totals.income, currency)}
            </p>
          </div>
          <div className="rounded-xl bg-[#0f1624] border border-slate-800/80 p-3.5">
            <p className="text-[11px] text-slate-400">Filtered Expense</p>
            <p className="text-sm sm:text-base font-bold text-rose-400 font-mono mt-0.5">
              -{formatCurrency(totals.expense, currency)}
            </p>
          </div>
          <div className="rounded-xl bg-[#0f1624] border border-slate-800/80 p-3.5">
            <p className="text-[11px] text-slate-400">Net</p>
            <p
              className={`text-sm sm:text-base font-bold font-mono mt-0.5 ${
                totals.net >= 0 ? "text-white" : "text-rose-400"
              }`}
            >
              {totals.net >= 0 ? "+" : ""}
              {formatCurrency(totals.net, currency)}
            </p>
          </div>
        </div>

        {/* Transaction List */}
        <div className="rounded-2xl bg-[#0f1624] border border-slate-800/80 divide-y divide-slate-800/70">
          {filtered.map((tx) => {
            const wallet = walletMap.get(tx.wallet_id);
            const toWallet = tx.to_wallet_id ? walletMap.get(tx.to_wallet_id) : null;
            const category = tx.category_id ? categoryMap.get(tx.category_id) : null;

            return (
              <div
                key={tx.id}
                className="p-4 flex items-center justify-between gap-3 hover:bg-slate-800/20 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                      tx.type === "income"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : tx.type === "expense"
                        ? "bg-rose-500/15 text-rose-400"
                        : "bg-sky-500/15 text-sky-400"
                    }`}
                  >
                    {tx.type === "income" ? (
                      <ArrowDownLeft className="h-4 w-4" />
                    ) : tx.type === "expense" ? (
                      <ArrowUpRight className="h-4 w-4" />
                    ) : (
                      <ArrowLeftRight className="h-4 w-4" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">
                      {tx.type === "transfer"
                        ? `${wallet?.name ?? "Wallet"} → ${toWallet?.name ?? "Wallet"}`
                        : tx.note || category?.name || "Transaction"}
                    </p>
                    <p className="text-xs text-slate-400 truncate">
                      {tx.date} • {wallet?.name ?? "Wallet"}
                      {category ? ` • ${category.name}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`text-sm font-semibold font-mono ${
                      tx.type === "income"
                        ? "text-emerald-400"
                        : tx.type === "expense"
                        ? "text-rose-400"
                        : "text-sky-400"
                    }`}
                  >
                    {tx.type === "income" ? "+" : tx.type === "expense" ? "-" : ""}
                    {formatCurrency(tx.amount, currency)}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEditingTx(tx)}
                      title="Edit"
                      className="rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 transition"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteTransaction(tx.id)}
                      title="Delete"
                      className="rounded-lg p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {filtered.length === 0 && (
            <div className="py-12 text-center text-sm text-slate-500">
              No matching transactions found.
            </div>
          )}
        </div>
      </div>

      <TransactionModal
        open={Boolean(editingTx)}
        editing={editingTx}
        onClose={() => setEditingTx(null)}
      />
    </AppShell>
  );
}
