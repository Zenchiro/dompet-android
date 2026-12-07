"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Search,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useFinance } from "@/components/finance-provider";
import { TransactionModal } from "@/components/transaction-modal";
import { formatCurrency } from "@/lib/currency";
import type { Transaction, TransactionType } from "@/lib/types";

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatDayHeader(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function TransactionsPage() {
  const {
    transactions,
    wallets,
    categories,
    currency,
    deleteTransaction,
  } = useFinance();

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | TransactionType>("all");
  const [walletFilter, setWalletFilter] = useState("all");
  const [selectedMonth, setSelectedMonth] = useState("");
  const [showAllMonths, setShowAllMonths] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  React.useEffect(() => {
    const id = requestAnimationFrame(() => {
      const now = new Date();
      setSelectedMonth(
        `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
      );
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    if (selectedMonth) {
      years.add(Number(selectedMonth.slice(0, 4)));
    }
    for (const t of transactions) {
      const y = Number(t.date.slice(0, 4));
      if (Number.isFinite(y) && y > 1900) years.add(y);
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [transactions, selectedMonth]);

  const currentYear = selectedMonth ? Number(selectedMonth.slice(0, 4)) : 0;
  const currentMonthNum = selectedMonth ? Number(selectedMonth.slice(5, 7)) : 1;

  function shiftMonth(delta: number) {
    if (!selectedMonth) return;
    const d = new Date(currentYear, currentMonthNum - 1 + delta, 1);
    setSelectedMonth(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
    );
    setShowAllMonths(false);
  }

  function handleYearChange(year: number) {
    setSelectedMonth(`${year}-${String(currentMonthNum).padStart(2, "0")}`);
    setShowAllMonths(false);
  }

  function handleMonthChange(monthNum: number) {
    if (!currentYear) return;
    setSelectedMonth(`${currentYear}-${String(monthNum).padStart(2, "0")}`);
    setShowAllMonths(false);
  }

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
      if (!showAllMonths && selectedMonth && !t.date.startsWith(selectedMonth)) {
        return false;
      }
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
  }, [
    transactions,
    typeFilter,
    walletFilter,
    showAllMonths,
    selectedMonth,
    search,
    categoryMap,
    walletMap,
  ]);

  const groupedByDay = useMemo(() => {
    const groups = new Map<
      string,
      { date: string; items: Transaction[]; net: number }
    >();
    for (const tx of filtered) {
      const existing = groups.get(tx.date);
      const delta =
        tx.type === "income" ? tx.amount : tx.type === "expense" ? -tx.amount : 0;
      if (existing) {
        existing.items.push(tx);
        existing.net += delta;
      } else {
        groups.set(tx.date, { date: tx.date, items: [tx], net: delta });
      }
    }
    return Array.from(groups.values()).sort((a, b) =>
      b.date.localeCompare(a.date)
    );
  }, [filtered]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of filtered) {
      if (t.type === "income") income += t.amount;
      if (t.type === "expense") expense += t.amount;
    }
    return { income, expense, net: income - expense };
  }, [filtered]);

  const hasActiveFilters =
    search.trim().length > 0 || typeFilter !== "all" || walletFilter !== "all";

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Ledger</h1>
            <p className="text-sm text-slate-400">
              {filtered.length} transaction{filtered.length === 1 ? "" : "s"}
              {!showAllMonths && selectedMonth
                ? ` in ${MONTH_NAMES[currentMonthNum - 1]} ${currentYear}`
                : " (All time)"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-label="Search and filter transactions"
            title="Search & Filter"
            className={`relative rounded-xl p-2.5 border transition cursor-pointer ${
              filtersOpen || hasActiveFilters
                ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
                : "bg-[#0f1624] border-slate-800/80 text-slate-300 hover:text-white hover:bg-slate-800"
            }`}
          >
            <SlidersHorizontal className="h-5 w-5" />
            {hasActiveFilters && (
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-emerald-400" />
            )}
          </button>
        </div>

        {/* Collapsible Search & Filters */}
        {filtersOpen && (
          <div className="rounded-2xl bg-[#0f1624] border border-slate-800/80 p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
            </div>

            {hasActiveFilters && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setTypeFilter("all");
                    setWalletFilter("all");
                  }}
                  className="text-xs text-slate-400 hover:text-white underline underline-offset-4 cursor-pointer"
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>
        )}

        {/* Month / Year Switcher */}
        <div className="rounded-2xl bg-[#0f1624] border border-slate-800/80 p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="rounded-xl bg-[#090d16] hover:bg-slate-800 border border-slate-800 p-2 text-slate-300 transition cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <select
              value={currentMonthNum}
              onChange={(e) => handleMonthChange(Number(e.target.value))}
              aria-label="Select month"
              className="rounded-xl bg-[#090d16] border border-slate-800 px-3 py-2 text-sm font-semibold text-white focus:outline-none focus:border-emerald-500"
            >
              {MONTH_NAMES.map((name, idx) => (
                <option key={name} value={idx + 1}>
                  {name}
                </option>
              ))}
            </select>

            <select
              value={currentYear}
              onChange={(e) => handleYearChange(Number(e.target.value))}
              aria-label="Select year"
              className="rounded-xl bg-[#090d16] border border-slate-800 px-3 py-2 text-sm font-semibold text-white focus:outline-none focus:border-emerald-500"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="rounded-xl bg-[#090d16] hover:bg-slate-800 border border-slate-800 p-2 text-slate-300 transition cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                setSelectedMonth(
                  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
                );
                setShowAllMonths(false);
              }}
              className="rounded-xl px-3 py-2 text-xs font-medium bg-[#090d16] border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => setShowAllMonths((v) => !v)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold border transition cursor-pointer ${
                showAllMonths
                  ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
                  : "bg-[#090d16] border-slate-800 text-slate-400 hover:text-white"
              }`}
            >
              {showAllMonths ? "Showing All Time" : "All"}
            </button>
          </div>
        </div>

        {/* Summary Bar */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-[#0f1624] border border-slate-800/80 p-3.5">
            <p className="text-[11px] text-slate-400">Income</p>
            <p className="text-sm sm:text-base font-bold text-emerald-400 font-mono mt-0.5">
              +{formatCurrency(totals.income, currency)}
            </p>
          </div>
          <div className="rounded-xl bg-[#0f1624] border border-slate-800/80 p-3.5">
            <p className="text-[11px] text-slate-400">Expense</p>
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

        {/* Grouped Transaction List */}
        <div className="space-y-4">
          {groupedByDay.map((group) => (
            <div
              key={group.date}
              className="rounded-2xl bg-[#0f1624] border border-slate-800/80 overflow-hidden"
            >
              <div className="flex items-center justify-between px-4 py-2.5 bg-[#0c121e] border-b border-slate-800/80">
                <span className="text-xs font-semibold text-slate-300">
                  {formatDayHeader(group.date)}
                </span>
                <span
                  className={`text-xs font-semibold font-mono ${
                    group.net > 0
                      ? "text-emerald-400"
                      : group.net < 0
                      ? "text-rose-400"
                      : "text-slate-400"
                  }`}
                >
                  {group.net > 0 ? "+" : ""}
                  {formatCurrency(group.net, currency)}
                </span>
              </div>

              <div className="divide-y divide-slate-800/70">
                {group.items.map((tx) => {
                  const wallet = walletMap.get(tx.wallet_id);
                  const toWallet = tx.to_wallet_id
                    ? walletMap.get(tx.to_wallet_id)
                    : null;
                  const category = tx.category_id
                    ? categoryMap.get(tx.category_id)
                    : null;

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
                              ? `${wallet?.name ?? "Wallet"} → ${
                                  toWallet?.name ?? "Wallet"
                                }`
                              : tx.note || category?.name || "Transaction"}
                          </p>
                          <p className="text-xs text-slate-400 truncate">
                            {wallet?.name ?? "Wallet"}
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
                          {tx.type === "income"
                            ? "+"
                            : tx.type === "expense"
                            ? "-"
                            : ""}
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
              </div>
            </div>
          ))}

          {groupedByDay.length === 0 && (
            <div className="rounded-2xl bg-[#0f1624] border border-slate-800/80 py-12 text-center text-sm text-slate-500">
              No transactions found for this period.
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
