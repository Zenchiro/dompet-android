"use client";

import React, { useDeferredValue, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Filter,
  Search,
  Tag,
} from "lucide-react";
import { useFinance } from "@/components/finance-provider";
import { TransactionModal } from "@/components/transaction-modal";
import { MonthPickerBar } from "@/components/month-picker";
import { CollapsiblePanel } from "@/components/collapsible-panel";
import {
  formatCycleRange,
  getCurrentCycleMonth,
  getCycleRange,
  isDateInCycle,
} from "@/lib/billing-cycle";
import { CategoryIcon, resolveCategoryIconKey } from "@/lib/category-icons";
import { formatCurrency } from "@/lib/currency";
import { roundMoney } from "@/lib/finance-math";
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

const DAY_HEADER_FORMATTER = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
});
const DAY_HEADER_CACHE = new Map<string, string>();

function formatDayHeader(dateStr: string): string {
  const cached = DAY_HEADER_CACHE.get(dateStr);
  if (cached !== undefined) return cached;
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const formatted = DAY_HEADER_FORMATTER.format(new Date(y, m - 1, d));
  if (DAY_HEADER_CACHE.size > 400) DAY_HEADER_CACHE.clear();
  DAY_HEADER_CACHE.set(dateStr, formatted);
  return formatted;
}

export interface LedgerFilterRequest {
  id: number;
  month?: string;
  category: string;
}

export const TransactionsTab = React.memo(function TransactionsTab({
  filterRequest,
}: {
  filterRequest?: LedgerFilterRequest | null;
}) {
  const {
    transactions,
    wallets,
    walletMap,
    categories,
    categoryMap,
    currency,
    monthStartDay,
  } = useFinance();

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [typeFilter, setTypeFilter] = useState<"all" | TransactionType>("all");
  const [walletFilter, setWalletFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [selectedMonth, setSelectedMonth] = useState(() =>
    getCurrentCycleMonth(new Date(), monthStartDay)
  );
  const [showAllMonths, setShowAllMonths] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(50);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const prevMonthStartDayRef = useRef(monthStartDay);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const qMonth = params.get("month");
    const qCategory = params.get("category");
    if (qMonth && /^\d{4}-\d{2}$/.test(qMonth)) {
      setSelectedMonth(qMonth);
    }
    if (qCategory) {
      setCategoryFilter(qCategory);
      setFiltersOpen(true);
    }
  }, []);

  React.useEffect(() => {
    if (prevMonthStartDayRef.current === monthStartDay) return;
    prevMonthStartDayRef.current = monthStartDay;
    setSelectedMonth(getCurrentCycleMonth(new Date(), monthStartDay));
  }, [monthStartDay]);

  React.useEffect(() => {
    if (!filterRequest) return;
    const id = requestAnimationFrame(() => {
      if (filterRequest.month && /^\d{4}-\d{2}$/.test(filterRequest.month)) {
        setSelectedMonth(filterRequest.month);
        setShowAllMonths(false);
      }
      setCategoryFilter(filterRequest.category);
      setFiltersOpen(true);
    });
    return () => cancelAnimationFrame(id);
  }, [filterRequest]);

  const currentYear = selectedMonth ? Number(selectedMonth.slice(0, 4)) : 0;
  const currentMonthNum = selectedMonth ? Number(selectedMonth.slice(5, 7)) : 1;

  const activeCycleRange = useMemo(
    () => (selectedMonth ? getCycleRange(selectedMonth, monthStartDay) : null),
    [selectedMonth, monthStartDay]
  );

  const filtered = useMemo(() => {
    if (!showAllMonths && !activeCycleRange) return [];
    const q = deferredSearch.trim().toLowerCase();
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
      if (!showAllMonths && activeCycleRange && !isDateInCycle(t.date, activeCycleRange)) {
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
    activeCycleRange,
    deferredSearch,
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
      const delta = tx.exclude_from_stats
        ? 0
        : tx.type === "income"
        ? tx.amount
        : tx.type === "expense"
        ? -tx.amount
        : 0;
      if (existing) {
        existing.items.push(tx);
        existing.net = roundMoney(existing.net + delta, currency);
      } else {
        groups.set(tx.date, { date: tx.date, items: [tx], net: roundMoney(delta, currency) });
      }
    }
    return Array.from(groups.values()).sort((a, b) =>
      b.date.localeCompare(a.date)
    );
  }, [visibleTransactions, currency]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of filtered) {
      if (t.exclude_from_stats) continue;
      if (t.type === "income") income += t.amount;
      if (t.type === "expense") expense += t.amount;
    }
    income = roundMoney(income, currency);
    expense = roundMoney(expense, currency);
    return { income, expense, net: roundMoney(income - expense, currency) };
  }, [filtered, currency]);

  const hasActiveFilters =
    search.trim().length > 0 ||
    typeFilter !== "all" ||
    walletFilter !== "all" ||
    categoryFilter !== "all";

  return (
    <>
      <div className="max-w-6xl mx-auto px-5 py-4 sm:p-6 lg:p-8 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">Ledger</h1>
            <p className="text-sm text-ink-2">
              {filtered.length} transaction{filtered.length === 1 ? "" : "s"}
              {!showAllMonths && selectedMonth
                ? monthStartDay !== 1 && activeCycleRange
                  ? ` • ${formatCycleRange(activeCycleRange)}`
                  : ` in ${MONTH_NAMES[currentMonthNum - 1]} ${currentYear}`
                : " (All time)"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-label="Search and filter transactions"
            title="Search & Filter"
            className={`relative p-2 active:scale-95 transition cursor-pointer ${
              filtersOpen || hasActiveFilters
                ? "text-accent-ink"
                : "text-ink-2 hover:text-ink"
            }`}
          >
            <Filter className="h-6 w-6" />
            {hasActiveFilters && (
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-accent" />
            )}
          </button>
        </div>

        {/* Collapsible Search & Filters */}
        <CollapsiblePanel open={filtersOpen}>
          <div className="rounded-3xl bg-surface border border-line/70 card-shadow p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="relative">
                <Search className="h-4 w-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search note, category, wallet..."
                  className="w-full rounded-2xl bg-surface-2 border border-line pl-9 pr-3 py-2 text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-accent"
                />
              </div>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as "all" | TransactionType)}
                className="rounded-2xl bg-surface-2 border border-line px-3 py-2 text-sm text-ink focus:outline-none focus:border-accent"
              >
                <option value="all">All Types</option>
                <option value="expense">Expense</option>
                <option value="income">Income</option>
                <option value="transfer">Transfer</option>
              </select>

              <select
                value={walletFilter}
                onChange={(e) => setWalletFilter(e.target.value)}
                className="rounded-2xl bg-surface-2 border border-line px-3 py-2 text-sm text-ink focus:outline-none focus:border-accent"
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
                className="rounded-2xl bg-surface-2 border border-line px-3 py-2 text-sm text-ink focus:outline-none focus:border-accent"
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
                  className="text-xs font-semibold text-ink-2 hover:text-ink underline underline-offset-4 cursor-pointer"
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>
        </CollapsiblePanel>

        {/* Month / Year Switcher */}
        <MonthPickerBar
          value={selectedMonth}
          onChange={(next) => {
            setSelectedMonth(next);
            setShowAllMonths(false);
          }}
          rightSlot={
            <button
              type="button"
              onClick={() => setShowAllMonths((v) => !v)}
              className={`rounded-2xl px-3.5 py-2 text-xs font-bold border transition cursor-pointer ${
                showAllMonths
                  ? "bg-accent-soft border-accent-border text-accent-ink"
                  : "bg-surface-2 border-line text-ink-2 hover:text-ink"
              }`}
            >
              {showAllMonths ? "All Time" : "All"}
            </button>
          }
        />

        {/* Summary Bar */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <div className="rounded-2xl bg-surface border border-line/60 card-shadow p-3 sm:p-3.5 min-w-0">
            <p className="text-[11px] font-semibold text-ink-2">Income</p>
            <p className="text-xs sm:text-base font-extrabold text-income font-mono tabular-nums whitespace-nowrap truncate mt-0.5">
              {formatCurrency(totals.income, currency)}
            </p>
          </div>
          <div className="rounded-2xl bg-surface border border-line/60 card-shadow p-3 sm:p-3.5 min-w-0">
            <p className="text-[11px] font-semibold text-ink-2">Expense</p>
            <p className="text-xs sm:text-base font-extrabold text-expense font-mono tabular-nums whitespace-nowrap truncate mt-0.5">
              {formatCurrency(totals.expense, currency)}
            </p>
          </div>
          <div className="rounded-2xl bg-surface border border-line/60 card-shadow p-3 sm:p-3.5 min-w-0">
            <p className="text-[11px] font-semibold text-ink-2">Net</p>
            <p
              className={`text-xs sm:text-base font-extrabold font-mono tabular-nums whitespace-nowrap truncate mt-0.5 ${
                totals.net > 0
                  ? "text-income"
                  : totals.net < 0
                  ? "text-expense"
                  : "text-ink"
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
              style={{
                contentVisibility: "auto",
                containIntrinsicSize: `auto ${42 + group.items.length * 72}px`,
              }}
              className="rounded-3xl bg-surface border border-line/60 card-shadow overflow-hidden"
            >
              <div className="flex items-center justify-between px-4 py-2.5 bg-accent-soft border-b border-accent-border/40">
                <span className="text-xs font-bold text-accent-ink">
                  {formatDayHeader(group.date)}
                </span>
                <span
                  className={`text-xs font-bold font-mono tabular-nums ${
                    group.net > 0
                      ? "text-income"
                      : group.net < 0
                      ? "text-expense"
                      : "text-ink-3"
                  }`}
                >
                  {formatCurrency(Math.abs(group.net), currency)}
                </span>
              </div>

              <div className="divide-y divide-line/60">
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
                      className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-surface-2/60 active:bg-surface-2 active:scale-[0.99] transition cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {tx.type === "transfer" ? (
                          <div className="h-10 w-10 rounded-2xl flex items-center justify-center shrink-0 bg-transfer-soft text-transfer">
                            <ArrowLeftRight className="h-4 w-4" />
                          </div>
                        ) : category ? (
                          <div
                            className="h-10 w-10 rounded-2xl flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: `${category.color || "#8a928d"}22`,
                              color: category.color || "#646e68",
                            }}
                          >
                            <CategoryIcon
                              name={resolveCategoryIconKey(category)}
                              className="h-4 w-4"
                            />
                          </div>
                        ) : (
                          <div className="h-10 w-10 rounded-2xl flex items-center justify-center shrink-0 bg-surface-2 text-ink-3">
                            <Tag className="h-4 w-4" />
                          </div>
                        )}

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <p className="text-sm font-bold text-ink truncate">
                              {tx.type === "transfer"
                                ? `${wallet?.name ?? "Wallet"} → ${
                                    toWallet?.name ?? "Wallet"
                                  }`
                                : tx.note || category?.name || "Transaction"}
                            </p>
                            {tx.exclude_from_stats && (
                              <span className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[10px] font-bold text-ink-3 shrink-0">
                                Adj
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-ink-2 truncate">
                            {wallet?.name ?? "Wallet"}
                            {category ? ` • ${category.name}` : ""}
                            {tx.native_amount !== undefined && tx.native_currency
                              ? ` • ${formatCurrency(tx.native_amount, tx.native_currency)}`
                              : ""}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`text-sm font-bold font-mono tabular-nums shrink-0 ${
                          tx.type === "income"
                            ? "text-income"
                            : tx.type === "expense"
                            ? "text-expense"
                            : "text-transfer"
                        }`}
                      >
                        {tx.type === "income" ? "+" : tx.type === "expense" ? "-" : ""}
                        {formatCurrency(tx.amount, currency)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {groupedByDay.length === 0 && (
            <div className="rounded-3xl bg-surface border border-line/60 card-shadow py-12 px-4 text-center space-y-3">
              <p className="text-sm text-ink-3">
                No transactions found for this period.
              </p>
              {!showAllMonths && search.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllMonths(true)}
                  className="inline-flex items-center gap-2 rounded-2xl bg-accent-soft border border-accent-border px-4 py-2 text-xs font-bold text-accent-ink transition cursor-pointer"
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
              onClick={() => setVisibleLimit((n) => n + 50)}
              className="w-full rounded-3xl bg-surface hover:bg-surface-2 border border-line/70 card-shadow py-3 text-sm font-bold text-accent-ink transition cursor-pointer"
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
    </>
  );
});
