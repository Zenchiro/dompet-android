"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Wallet as WalletIcon,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useFinance } from "@/components/finance-provider";
import { CashflowBarChart, CategoryDonutChart } from "@/components/charts";
import { TransactionModal } from "@/components/transaction-modal";
import { formatCurrency } from "@/lib/currency";
import type { Transaction } from "@/lib/types";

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

export default function DashboardPage() {
  const router = useRouter();
  const {
    wallets,
    categories,
    transactions,
    budgets,
    currency,
    loading,
  } = useFinance();

  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [selectedMonth, setSelectedMonth] = useState("");
  const [defaultMonth, setDefaultMonth] = useState("");
  const [calendarOpen, setCalendarOpen] = useState(false);

  React.useEffect(() => {
    const id = requestAnimationFrame(() => {
      const now = new Date();
      const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      setDefaultMonth(ym);
      setSelectedMonth(ym);
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const currentMonth = selectedMonth;
  const selectedYear = selectedMonth ? Number(selectedMonth.slice(0, 4)) : 0;
  const selectedMonthNum = selectedMonth ? Number(selectedMonth.slice(5, 7)) : 1;

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    if (selectedYear) years.add(selectedYear);
    for (const t of transactions) {
      const y = Number(t.date.slice(0, 4));
      if (Number.isFinite(y) && y > 1900) years.add(y);
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [transactions, selectedYear]);

  function shiftMonth(delta: number) {
    if (!selectedMonth) return;
    const d = new Date(selectedYear, selectedMonthNum - 1 + delta, 1);
    setSelectedMonth(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
    );
  }

  const selectedMonthLabel = selectedMonth
    ? new Date(selectedYear, selectedMonthNum - 1, 1).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      })
    : "this month";

  const activeWallets = useMemo(
    () => wallets.filter((w) => !w.is_archived),
    [wallets]
  );

  const includedWallets = useMemo(
    () => activeWallets.filter((w) => w.include_in_net_worth !== false),
    [activeWallets]
  );

  const netWorth = useMemo(
    () => includedWallets.reduce((sum, w) => sum + w.balance, 0),
    [includedWallets]
  );

  const monthlyStats = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of transactions) {
      if (!t.date.startsWith(currentMonth)) continue;
      if (t.type === "income") income += t.amount;
      if (t.type === "expense") expense += t.amount;
    }
    const net = income - expense;
    const savingsRate = income > 0 ? Math.round((net / income) * 100) : 0;
    return { income, expense, net, savingsRate };
  }, [transactions, currentMonth]);

  const cashflowSeries = useMemo(() => {
    if (!selectedMonth) return [];
    const points = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(selectedYear, selectedMonthNum - 1 - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-US", { month: "short" });
      let income = 0;
      let expense = 0;
      for (const t of transactions) {
        if (!t.date.startsWith(key)) continue;
        if (t.type === "income") income += t.amount;
        if (t.type === "expense") expense += t.amount;
      }
      points.push({ month: key, label, income, expense });
    }
    return points;
  }, [transactions, selectedMonth, selectedYear, selectedMonthNum]);

  const categoryBreakdown = useMemo(() => {
    const catMap = new Map(categories.map((c) => [c.id, c]));
    const totals = new Map<string, number>();
    let grandTotal = 0;

    for (const t of transactions) {
      if (t.type !== "expense" || !t.date.startsWith(currentMonth)) continue;
      const key = t.category_id ?? "uncategorized";
      totals.set(key, (totals.get(key) ?? 0) + t.amount);
      grandTotal += t.amount;
    }

    const slices = Array.from(totals.entries())
      .map(([id, amount]) => {
        const cat = catMap.get(id);
        return {
          id,
          name: cat?.name ?? "Uncategorized",
          color: cat?.color ?? "#64748b",
          amount,
          percent: grandTotal > 0 ? Math.round((amount / grandTotal) * 100) : 0,
        };
      })
      .sort((a, b) => b.amount - a.amount);

    return { slices, grandTotal };
  }, [transactions, categories, currentMonth]);

  const budgetAlerts = useMemo(() => {
    const catMap = new Map(categories.map((c) => [c.id, c]));
    const spentByCat = new Map<string, number>();
    for (const t of transactions) {
      if (t.type === "expense" && t.date.startsWith(currentMonth) && t.category_id) {
        spentByCat.set(t.category_id, (spentByCat.get(t.category_id) ?? 0) + t.amount);
      }
    }
    return budgets
      .filter((b) => b.month === currentMonth)
      .map((b) => {
        const spent = spentByCat.get(b.category_id) ?? 0;
        const pct = Math.round((spent / b.amount) * 100);
        const cat = catMap.get(b.category_id);
        return { ...b, spent, pct, categoryName: cat?.name ?? "Category" };
      })
      .filter((b) => b.pct >= 80)
      .sort((a, b) => b.pct - a.pct);
  }, [budgets, transactions, categories, currentMonth]);

  const walletMap = useMemo(
    () => new Map(wallets.map((w) => [w.id, w])),
    [wallets]
  );
  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const recentTransactions = useMemo(
    () =>
      (currentMonth
        ? transactions.filter((t) => t.date.startsWith(currentMonth))
        : transactions
      ).slice(0, 6),
    [transactions, currentMonth]
  );

  const isCustomMonth = Boolean(defaultMonth && selectedMonth && selectedMonth !== defaultMonth);

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Dashboard</h1>
            <p className="text-sm text-slate-400">
              Overview for {selectedMonthLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCalendarOpen((v) => !v)}
            aria-label="Select month"
            title="Switch Month"
            className={`relative rounded-xl p-2.5 border transition cursor-pointer ${
              calendarOpen || isCustomMonth
                ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
                : "bg-[#0f1624] border-slate-800/80 text-slate-300 hover:text-white hover:bg-slate-800"
            }`}
          >
            <Calendar className="h-5 w-5" />
            {isCustomMonth && (
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-emerald-400" />
            )}
          </button>
        </div>

        {/* Collapsible Month / Year Picker */}
        {calendarOpen && (
          <div className="rounded-2xl bg-[#0f1624] border border-slate-800/80 p-3 flex flex-wrap items-center justify-between gap-2 animate-panel">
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
                value={selectedMonthNum}
                onChange={(e) =>
                  selectedYear &&
                  setSelectedMonth(
                    `${selectedYear}-${String(Number(e.target.value)).padStart(2, "0")}`
                  )
                }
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
                value={selectedYear}
                onChange={(e) =>
                  setSelectedMonth(
                    `${Number(e.target.value)}-${String(selectedMonthNum).padStart(2, "0")}`
                  )
                }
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

            {isCustomMonth && (
              <button
                type="button"
                onClick={() => setSelectedMonth(defaultMonth)}
                className="rounded-xl px-3 py-2 text-xs font-medium bg-[#090d16] border border-slate-800 text-emerald-300 hover:bg-slate-800 transition cursor-pointer"
              >
                Back to This Month
              </button>
            )}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-28 rounded-2xl bg-[#0f1624] border border-slate-800/80 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <>
            {/* KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-gradient-to-br from-emerald-500/15 via-[#0f1928] to-[#0c1320] border border-emerald-500/25 p-5 shadow-lg shadow-emerald-950/20">
                <div className="flex items-center justify-between text-xs font-medium text-emerald-300/90">
                  <span>Total Net Worth</span>
                  <div className="h-7 w-7 rounded-lg bg-emerald-500/15 flex items-center justify-center">
                    <WalletIcon className="h-4 w-4 text-emerald-400" />
                  </div>
                </div>
                <p className="mt-2.5 text-2xl font-bold text-white tracking-tight tabular-nums">
                  {formatCurrency(netWorth, currency)}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {includedWallets.length === activeWallets.length
                    ? `Across ${activeWallets.length} active wallets`
                    : `${includedWallets.length} of ${activeWallets.length} wallets included`}
                </p>
              </div>

              <div className="rounded-2xl bg-[#0f1624] border border-slate-800/80 p-5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Monthly Income</span>
                  <div className="h-7 w-7 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                    <ArrowDownLeft className="h-4 w-4 text-emerald-400" />
                  </div>
                </div>
                <p className="mt-2.5 text-2xl font-bold text-emerald-400 tracking-tight tabular-nums">
                  +{formatCurrency(monthlyStats.income, currency)}
                </p>
                <p className="mt-1 text-xs text-slate-500">This month</p>
              </div>

              <div className="rounded-2xl bg-[#0f1624] border border-slate-800/80 p-5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Monthly Expense</span>
                  <div className="h-7 w-7 rounded-lg bg-rose-500/10 flex items-center justify-center">
                    <ArrowUpRight className="h-4 w-4 text-rose-400" />
                  </div>
                </div>
                <p className="mt-2.5 text-2xl font-bold text-rose-400 tracking-tight tabular-nums">
                  -{formatCurrency(monthlyStats.expense, currency)}
                </p>
                <p className="mt-1 text-xs text-slate-500">This month</p>
              </div>

              <div className="rounded-2xl bg-[#0f1624] border border-slate-800/80 p-5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Net Cashflow</span>
                  <div className="h-7 w-7 rounded-lg bg-sky-500/10 flex items-center justify-center">
                    <TrendingUp className="h-4 w-4 text-sky-400" />
                  </div>
                </div>
                <p
                  className={`mt-2.5 text-2xl font-bold tracking-tight tabular-nums ${
                    monthlyStats.net >= 0 ? "text-white" : "text-rose-400"
                  }`}
                >
                  {monthlyStats.net >= 0 ? "+" : ""}
                  {formatCurrency(monthlyStats.net, currency)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Savings rate:{" "}
                  <span
                    className={
                      monthlyStats.savingsRate >= 0
                        ? "text-emerald-400 font-medium"
                        : "text-rose-400 font-medium"
                    }
                  >
                    {monthlyStats.savingsRate}%
                  </span>
                </p>
              </div>
            </div>

            {/* Budget Alerts */}
            {budgetAlerts.length > 0 && (
              <div className="rounded-2xl bg-amber-500/10 border border-amber-500/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-amber-200">
                      Budget Alert ({budgetAlerts.length})
                    </p>
                    <p className="text-xs text-amber-300/80 mt-0.5">
                      {budgetAlerts
                        .map((b) => `${b.categoryName} (${b.pct}%)`)
                        .join(" • ")}
                    </p>
                  </div>
                </div>
                <Link
                  href="/budgets"
                  className="text-xs font-semibold text-amber-300 hover:text-amber-200 underline underline-offset-4 shrink-0"
                >
                  Review Budgets
                </Link>
              </div>
            )}

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[#0f1624] border border-slate-800/80 p-5">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-sm font-semibold text-white">6-Month Cashflow</h2>
                  <span className="text-xs text-slate-500">Income vs Expense</span>
                </div>
                <CashflowBarChart data={cashflowSeries} currency={currency} />
              </div>

              <div className="rounded-2xl bg-[#0f1624] border border-slate-800/80 p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold text-white">Expense Breakdown</h2>
                  <span className="text-xs text-slate-500">This month</span>
                </div>
                <CategoryDonutChart
                  slices={categoryBreakdown.slices}
                  total={categoryBreakdown.grandTotal}
                  currency={currency}
                  onSelectCategory={(catId) => {
                    const params = new URLSearchParams();
                    if (currentMonth) params.set("month", currentMonth);
                    params.set("category", catId);
                    router.push(`/transactions?${params.toString()}`);
                  }}
                />
              </div>
            </div>

            {/* Wallets & Recent Transactions */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-[#0f1624] border border-slate-800/80 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-white">Wallets</h2>
                  <Link
                    href="/wallets"
                    className="text-xs text-emerald-400 hover:text-emerald-300"
                  >
                    Manage
                  </Link>
                </div>
                <div className="space-y-2.5">
                  {activeWallets.slice(0, 5).map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between rounded-xl bg-[#090d16] border border-slate-800/70 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="h-3 w-3 rounded-full shrink-0"
                          style={{ backgroundColor: w.color }}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-200 truncate">
                            {w.name}
                          </p>
                          <p className="text-[11px] uppercase text-slate-500">{w.type}</p>
                        </div>
                      </div>
                      <span
                        className={`text-sm font-semibold font-mono ${
                          w.balance < 0 ? "text-rose-400" : "text-white"
                        }`}
                      >
                        {formatCurrency(w.balance, currency)}
                      </span>
                    </div>
                  ))}
                  {activeWallets.length === 0 && (
                    <p className="text-xs text-slate-500 py-4 text-center">
                      No wallets yet. Create one in Wallets.
                    </p>
                  )}
                </div>
              </div>

              <div className="lg:col-span-2 rounded-2xl bg-[#0f1624] border border-slate-800/80 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-white">Recent Transactions</h2>
                  <Link
                    href="/transactions"
                    className="text-xs text-emerald-400 hover:text-emerald-300"
                  >
                    View all
                  </Link>
                </div>

                <div className="divide-y divide-slate-800/70">
                  {recentTransactions.map((tx) => {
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
                        className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-800/25 rounded-lg px-2 transition cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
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
                            <p className="text-sm font-medium text-slate-200 truncate">
                              {tx.type === "transfer"
                                ? `${wallet?.name ?? "Wallet"} → ${toWallet?.name ?? "Wallet"}`
                                : tx.note || category?.name || "Transaction"}
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              {tx.date} • {wallet?.name ?? "Wallet"}
                              {category ? ` • ${category.name}` : ""}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`text-sm font-semibold font-mono shrink-0 ${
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
                      </button>
                    );
                  })}

                  {recentTransactions.length === 0 && (
                    <p className="text-xs text-slate-500 py-8 text-center">
                      No transactions yet. Tap Quick Add to record your first entry.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      <TransactionModal
        open={Boolean(editingTx)}
        editing={editingTx}
        onClose={() => setEditingTx(null)}
      />
    </AppShell>
  );
}
