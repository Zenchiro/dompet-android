"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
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
  } = useFinance();

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | TransactionType>("all");
  const [walletFilter, setWalletFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [selectedMonth, setSelectedMonth] = useState("");
  const [showAllMonths, setShowAllMonths] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(100);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  React.useEffect(() => {
    const id = requestAnimationFrame(() => {
      const params = new URLSearchParams(window.location.search);
      const qMonth = params.get("month");
      const qCategory = params.get("category");
      const now = new Date();
      const defaultYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

      setSelectedMonth(qMonth && /^\d{4}-\d{2}$/.test(qMonth) ? qMonth : defaultYm);
      if (qCategory) {
        setCategoryFilter(qCategory);
        setFiltersOpen(true);
      }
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
    if (!showAllMonths && !selectedMonth) return [];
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
      if (categoryFilter !== "all") {
        if (categoryFilter === "uncategorized") {
          if (t.category_id !== null) return false;
        } else if (t.category_id !== categoryFilter) {
          return false;
        }
      }
      if (!showAllMonths && !t.date.startsWith(selectedMonth)) {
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
    categoryFilter,
    showAllMonths,
    selectedMonth,
    search,
    categoryMap,
    walletMap,
  ]);

  const visibleTransactions = useMemo(
    () => filtered.slice(0, visibleLimit),
    [filtered, visibleLimit]
  );

  const groupedByDay = useMemo(() => {
    const groups = new Map<
      string,
      { date: string; items: Transaction[]; net: number }
    >();
    for (const tx of visibleTransactions) {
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
  }, [visibleTransactions]);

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
    search.trim().length > 0 ||
    typeFilter !== "all" ||
    walletFilter !== "all" ||
    categoryFilter !== "all";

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
          <div className="rounded-2xl bg-[#0f1624] border border-slate-800/80 p-4 space-y-3 animate-panel">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-xl bg-[#090d16] border border-slate-800 px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="all">All Categories</option>
                <option value="uncategorized">Uncategorized</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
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
                    setCategoryFilter("all");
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
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <div className="rounded-xl bg-[#0f1624] border border-slate-800/80 p-3 sm:p-3.5 min-w-0">
            <p className="text-[11px] text-slate-400">Income</p>
            <p className="text-xs sm:text-base font-bold text-emerald-400 font-mono tabular-nums whitespace-nowrap truncate mt-0.5">
              {formatCurrency(totals.income, currency)}
            </p>
          </div>
          <div className="rounded-xl bg-[#0f1624] border border-slate-800/80 p-3 sm:p-3.5 min-w-0">
            <p className="text-[11px] text-slate-400">Expense</p>
            <p className="text-xs sm:text-base font-bold text-rose-400 font-mono tabular-nums whitespace-nowrap truncate mt-0.5">
              {formatCurrency(totals.expense, currency)}
            </p>
          </div>
          <div className="rounded-xl bg-[#0f1624] border border-slate-800/80 p-3 sm:p-3.5 min-w-0">
            <p className="text-[11px] text-slate-400">Net</p>
            <p
              className={`text-xs sm:text-base font-bold font-mono tabular-nums whitespace-nowrap truncate mt-0.5 ${
                totals.net > 0
                  ? "text-emerald-400"
                  : totals.net < 0
                  ? "text-rose-400"
                  : "text-white"
              }`}
            >
              {formatCurrency(Math.abs(totals.net), currency)}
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
                  className={`text-xs font-semibold font-mono tabular-nums ${
                    group.net > 0
                      ? "text-emerald-400"
                      : group.net < 0
                      ? "text-rose-400"
                      : "text-slate-400"
                  }`}
                >
                  {formatCurrency(Math.abs(group.net), currency)}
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
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => setEditingTx(tx)}
                      className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-800/25 active:bg-slate-800/40 active:scale-[0.99] transition cursor-pointer"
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

                      <span
                        className={`text-sm font-semibold font-mono tabular-nums shrink-0 ${
                          tx.type === "income"
                            ? "text-emerald-400"
                            : tx.type === "expense"
                            ? "text-rose-400"
                            : "text-sky-400"
                        }`}
                      >
                        {formatCurrency(tx.amount, currency)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {groupedByDay.length === 0 && (
            <div className="rounded-2xl bg-[#0f1624] border border-slate-800/80 py-12 px-4 text-center space-y-3">
              <p className="text-sm text-slate-500">
                No transactions found for this period.
              </p>
              {!showAllMonths && search.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllMonths(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 px-4 py-2 text-xs font-semibold text-emerald-300 transition cursor-pointer"
                >
                  <Search className="h-3.5 w-3.5" />
                  Search &ldquo;{search.trim()}&rdquo; across All Time
                </button>
              )}
            </div>
          )}

          {filtered.length > visibleLimit && (
            <button
              type="button"
              onClick={() => setVisibleLimit((n) => n + 100)}
              className="w-full rounded-2xl bg-[#0f1624] hover:bg-slate-800/70 border border-slate-800/80 py-3 text-sm font-medium text-emerald-300 transition cursor-pointer"
            >
              Load more ({filtered.length - visibleLimit} remaining)
            </button>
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
