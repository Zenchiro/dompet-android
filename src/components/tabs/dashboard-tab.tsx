"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Calendar,
  Eye,
  EyeOff,
  Settings,
  Tag,
  TrendingUp,
} from "lucide-react";
import { useFinance, useUiPreferences } from "@/components/finance-provider";
import { CashflowBarChart, CategoryDonutChart } from "@/components/charts";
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
import { resolveMonthBudgets, roundMoney, sumMoney } from "@/lib/finance-math";
import type { Transaction } from "@/lib/types";

export interface DashboardTabProps {
  onNavigateTab: (tabIndex: number) => void;
  onSelectCategoryFilter: (filter: { month?: string; category: string }) => void;
  onOpenSettings?: () => void;
}

export const DashboardTab = React.memo(function DashboardTab({
  onNavigateTab,
  onSelectCategoryFilter,
  onOpenSettings,
}: DashboardTabProps) {
  const {
    wallets,
    walletMap,
    categoryMap,
    transactions,
    budgets,
    currency,
    monthStartDay,
    loading,
  } = useFinance();
  const { hideNetWorth, toggleHideNetWorth } = useUiPreferences();

  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [selectedMonth, setSelectedMonth] = useState(() =>
    getCurrentCycleMonth(new Date(), monthStartDay)
  );
  const [defaultMonth, setDefaultMonth] = useState(() =>
    getCurrentCycleMonth(new Date(), monthStartDay)
  );
  const [calendarOpen, setCalendarOpen] = useState(false);
  const prevMonthStartDayRef = useRef(monthStartDay);

  React.useEffect(() => {
    if (prevMonthStartDayRef.current === monthStartDay) return;
    prevMonthStartDayRef.current = monthStartDay;
    const ym = getCurrentCycleMonth(new Date(), monthStartDay);
    setDefaultMonth(ym);
    setSelectedMonth(ym);
  }, [monthStartDay]);

  const currentMonth = selectedMonth;
  const selectedYear = selectedMonth ? Number(selectedMonth.slice(0, 4)) : 0;
  const selectedMonthNum = selectedMonth ? Number(selectedMonth.slice(5, 7)) : 1;

  const activeWallets = useMemo(
    () => wallets.filter((w) => !w.is_archived),
    [wallets]
  );

  const includedWallets = useMemo(
    () => activeWallets.filter((w) => w.include_in_net_worth !== false),
    [activeWallets]
  );

  const netWorth = useMemo(
    () => sumMoney(includedWallets.map((w) => w.balance), currency),
    [includedWallets, currency]
  );

  const activeCycleRange = useMemo(
    () => (currentMonth ? getCycleRange(currentMonth, monthStartDay) : null),
    [currentMonth, monthStartDay]
  );

  // Single-pass aggregation for monthly KPIs, 6-month cashflow, category breakdown,
  // budget alerts, and recent transactions.
  const {
    monthlyStats,
    cashflowSeries,
    categoryBreakdown,
    budgetAlerts,
    recentTransactions,
  } = useMemo(() => {
    const buckets: Array<{
      month: string;
      label: string;
      range: { start: string; end: string };
      income: number;
      expense: number;
    }> = [];
    if (selectedMonth) {
      for (let i = 5; i >= 0; i--) {
        const d = new Date(selectedYear, selectedMonthNum - 1 - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        const label = d.toLocaleDateString("en-US", { month: "short" });
        buckets.push({
          month: key,
          label,
          range: getCycleRange(key, monthStartDay),
          income: 0,
          expense: 0,
        });
      }
    }

    const earliestStart = buckets[0]?.range.start ?? "";
    const latestEnd = buckets[buckets.length - 1]?.range.end ?? "";

    let monthIncome = 0;
    let monthExpense = 0;
    const catTotals = new Map<string, number>();
    let expenseGrandTotal = 0;
    const spentByCat = new Map<string, number>();
    const recent: Transaction[] = [];

    for (const t of transactions) {
      const isCurrent = activeCycleRange ? isDateInCycle(t.date, activeCycleRange) : true;

      if (isCurrent && recent.length < 6) {
        recent.push(t);
      }

      if (t.exclude_from_stats) continue;

      if (buckets.length > 0 && t.date >= earliestStart && t.date <= latestEnd) {
        for (const bucket of buckets) {
          if (isDateInCycle(t.date, bucket.range)) {
            if (t.type === "income") bucket.income += t.amount;
            else if (t.type === "expense") bucket.expense += t.amount;
            break;
          }
        }
      }

      if (activeCycleRange && isCurrent) {
        if (t.type === "income") {
          monthIncome += t.amount;
        } else if (t.type === "expense") {
          monthExpense += t.amount;
          expenseGrandTotal += t.amount;
          const key = t.category_id ?? "uncategorized";
          catTotals.set(key, (catTotals.get(key) ?? 0) + t.amount);
          if (t.category_id) {
            spentByCat.set(t.category_id, (spentByCat.get(t.category_id) ?? 0) + t.amount);
          }
        }
      }
    }

    const roundedIncome = roundMoney(monthIncome, currency);
    const roundedExpense = roundMoney(monthExpense, currency);
    const net = roundMoney(roundedIncome - roundedExpense, currency);
    const savingsRate = roundedIncome > 0 ? Math.round((net / roundedIncome) * 100) : 0;

    const series = buckets.map((b) => ({
      month: b.month,
      label: b.label,
      income: roundMoney(b.income, currency),
      expense: roundMoney(b.expense, currency),
    }));

    const grandTotal = roundMoney(expenseGrandTotal, currency);
    const slices = Array.from(catTotals.entries())
      .map(([id, amount]) => {
        const cat = categoryMap.get(id);
        const rounded = roundMoney(amount, currency);
        return {
          id,
          name: cat?.name ?? "Uncategorized",
          color: cat?.color ?? "#64748b",
          amount: rounded,
          percent: grandTotal > 0 ? Math.round((rounded / grandTotal) * 100) : 0,
        };
      })
      .sort((a, b) => b.amount - a.amount);

    const { categoryBudgets } = resolveMonthBudgets(budgets, currentMonth);
    const alerts = categoryBudgets
      .map((b) => {
        const spent = roundMoney(spentByCat.get(b.category_id) ?? 0, currency);
        const pct = Math.round((spent / b.amount) * 100);
        const cat = categoryMap.get(b.category_id);
        return { ...b, spent, pct, categoryName: cat?.name ?? "Category" };
      })
      .filter((b) => b.pct >= 80)
      .sort((a, b) => b.pct - a.pct);

    return {
      monthlyStats: {
        income: roundedIncome,
        expense: roundedExpense,
        net,
        savingsRate,
      },
      cashflowSeries: series,
      categoryBreakdown: { slices, grandTotal },
      budgetAlerts: alerts,
      recentTransactions: recent,
    };
  }, [
    transactions,
    budgets,
    categoryMap,
    selectedMonth,
    selectedYear,
    selectedMonthNum,
    currentMonth,
    activeCycleRange,
    monthStartDay,
    currency,
  ]);

  const isCustomMonth = Boolean(defaultMonth && selectedMonth && selectedMonth !== defaultMonth);

  return (
    <>
      <div className="max-w-6xl mx-auto px-5 py-4 sm:p-6 lg:p-8 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">Dashboard</h1>
            <p className="text-sm text-ink-2">
              {activeCycleRange ? formatCycleRange(activeCycleRange) : ""}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setCalendarOpen((v) => !v)}
              aria-label="Select month"
              title="Switch Month"
              className={`relative p-2 active:scale-95 transition cursor-pointer ${
                calendarOpen || isCustomMonth
                  ? "text-accent-ink"
                  : "text-ink-2 hover:text-ink"
              }`}
            >
              <Calendar className="h-6 w-6" />
              {isCustomMonth && (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-accent" />
              )}
            </button>
            {onOpenSettings ? (
              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Settings"
                title="Settings"
                className="md:hidden p-2 text-ink-2 hover:text-ink active:scale-95 transition cursor-pointer"
              >
                <Settings className="h-6 w-6" />
              </button>
            ) : (
              <Link
                href="/settings/"
                aria-label="Settings"
                title="Settings"
                className="md:hidden p-2 text-ink-2 hover:text-ink active:scale-95 transition"
              >
                <Settings className="h-6 w-6" />
              </Link>
            )}
          </div>
        </div>

        {/* Collapsible Month / Year Picker */}
        <CollapsiblePanel open={calendarOpen}>
          <MonthPickerBar
            value={selectedMonth}
            onChange={setSelectedMonth}
          />
        </CollapsiblePanel>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-28 rounded-3xl bg-surface border border-line/70 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <>
            {/* KPI Summary Cards — Above-the-Fold Mobile Layout */}
            <div className="space-y-3">
              {/* Hero Total Net Worth Card — Flat Solid Pastel */}
              <div className="rounded-3xl hero-card p-5">
                <div className="flex items-center justify-between text-xs font-bold text-accent-fg/85">
                  <span>Total Net Worth</span>
                  <button
                    type="button"
                    onClick={toggleHideNetWorth}
                    aria-label={hideNetWorth ? "Show net worth" : "Hide net worth"}
                    title={hideNetWorth ? "Show net worth" : "Hide net worth"}
                    className="p-1.5 -mr-1.5 text-accent-fg/85 hover:text-accent-fg active:scale-95 transition cursor-pointer"
                  >
                    {hideNetWorth ? (
                      <EyeOff className="h-5 w-5" />
                    ) : (
                      <Eye className="h-5 w-5" />
                    )}
                  </button>
                </div>
                <p className="mt-2 text-3xl sm:text-4xl font-extrabold text-accent-fg tracking-tight tabular-nums">
                  {hideNetWorth ? "••••••••" : formatCurrency(netWorth, currency)}
                </p>
                <p className="mt-1.5 text-xs text-accent-fg/80 font-semibold">
                  {includedWallets.length === activeWallets.length
                    ? `Across ${activeWallets.length} active wallets`
                    : `${includedWallets.length} of ${activeWallets.length} wallets included`}
                </p>
              </div>

              {/* Compact Income & Expense Row */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-3xl bg-surface border border-line/60 card-shadow p-4 min-w-0">
                  <div className="flex items-center justify-between gap-1 text-xs font-semibold text-ink-2">
                    <span className="truncate">Income</span>
                    <ArrowDownLeft className="h-4 w-4 text-income shrink-0" />
                  </div>
                  <p className="mt-1.5 text-base sm:text-xl font-extrabold text-income tracking-tight tabular-nums truncate">
                    +{formatCurrency(monthlyStats.income, currency)}
                  </p>
                </div>

                <div className="rounded-3xl bg-surface border border-line/60 card-shadow p-4 min-w-0">
                  <div className="flex items-center justify-between gap-1 text-xs font-semibold text-ink-2">
                    <span className="truncate">Expense</span>
                    <ArrowUpRight className="h-4 w-4 text-expense shrink-0" />
                  </div>
                  <p className="mt-1.5 text-base sm:text-xl font-extrabold text-expense tracking-tight tabular-nums truncate">
                    -{formatCurrency(monthlyStats.expense, currency)}
                  </p>
                </div>
              </div>

              {/* Compact Net Cashflow Strip */}
              <div className="rounded-3xl bg-surface border border-line/60 card-shadow px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <TrendingUp className="h-4 w-4 text-transfer shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold text-ink-2 block leading-tight">
                      Net Cashflow
                    </span>
                    <span
                      className={`text-base sm:text-lg font-extrabold tracking-tight tabular-nums truncate block ${
                        monthlyStats.net >= 0 ? "text-ink" : "text-expense"
                      }`}
                    >
                      {monthlyStats.net >= 0 ? "+" : ""}
                      {formatCurrency(monthlyStats.net, currency)}
                    </span>
                  </div>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold tabular-nums shrink-0 ${
                    monthlyStats.savingsRate >= 0
                      ? "bg-income-soft text-income"
                      : "bg-expense-soft text-expense"
                  }`}
                >
                  {monthlyStats.savingsRate}% saved
                </span>
              </div>
            </div>

            {/* Budget Alerts */}
            {budgetAlerts.length > 0 && (
              <div className="rounded-3xl bg-warning-soft border border-warning/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-warning shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-ink">
                      Budget Alert ({budgetAlerts.length})
                    </p>
                    <p className="text-xs text-ink-2 mt-0.5">
                      {budgetAlerts
                        .map((b) => `${b.categoryName} (${b.pct}%)`)
                        .join(" • ")}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab(3)}
                  className="text-xs font-bold text-warning hover:opacity-80 underline underline-offset-4 shrink-0 cursor-pointer text-left"
                >
                  Review Budgets
                </button>
              </div>
            )}

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-3xl bg-surface border border-line/60 card-shadow p-5">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-sm font-bold text-ink">6-Month Cashflow</h2>
                  <span className="text-xs text-ink-3 font-medium">Income vs Expense</span>
                </div>
                <CashflowBarChart data={cashflowSeries} currency={currency} />
              </div>

              <div className="rounded-3xl bg-surface border border-line/60 card-shadow p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-bold text-ink">Expense Breakdown</h2>
                  <span className="text-xs text-ink-3 font-medium">This cycle</span>
                </div>
                <CategoryDonutChart
                  slices={categoryBreakdown.slices}
                  total={categoryBreakdown.grandTotal}
                  currency={currency}
                  onSelectCategory={(catId) => {
                    onSelectCategoryFilter({
                      month: currentMonth || undefined,
                      category: catId,
                    });
                  }}
                />
              </div>
            </div>

            {/* Wallets & Recent Transactions */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="rounded-3xl bg-surface border border-line/60 card-shadow p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-ink">Wallets</h2>
                  <button
                    type="button"
                    onClick={() => onNavigateTab(2)}
                    className="text-xs font-bold text-accent-ink hover:opacity-80 cursor-pointer"
                  >
                    Manage
                  </button>
                </div>
                <div className="space-y-2.5">
                  {activeWallets.slice(0, 5).map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between rounded-2xl bg-accent-soft/65 border border-accent-border/40 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="h-3 w-3 rounded-full shrink-0"
                          style={{ backgroundColor: w.color }}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-ink truncate">
                            {w.name}
                          </p>
                          <p className="text-[11px] uppercase text-ink-3 font-semibold">{w.type}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <span
                          className={`text-sm font-bold font-mono tabular-nums block ${
                            (w.currency && w.currency !== currency
                              ? w.native_balance ?? w.native_opening_balance ?? 0
                              : w.balance) < 0
                              ? "text-expense"
                              : "text-ink"
                          }`}
                        >
                          {w.currency && w.currency !== currency
                            ? formatCurrency(w.native_balance ?? w.native_opening_balance ?? 0, w.currency)
                            : formatCurrency(w.balance, currency)}
                        </span>
                        {w.currency && w.currency !== currency && (
                          <span className="text-[10px] font-mono text-ink-3 tabular-nums">
                            ≈ {formatCurrency(w.balance, currency)}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                  {activeWallets.length === 0 && (
                    <p className="text-xs text-ink-3 py-4 text-center">
                      No wallets yet. Create one in Wallets.
                    </p>
                  )}
                </div>
              </div>

              <div className="lg:col-span-2 rounded-3xl bg-surface border border-line/60 card-shadow p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-ink">Recent Transactions</h2>
                  <button
                    type="button"
                    onClick={() => onNavigateTab(1)}
                    className="text-xs font-bold text-accent-ink hover:opacity-80 cursor-pointer"
                  >
                    View all
                  </button>
                </div>

                <div className="divide-y divide-line/60">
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
                        className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-surface-2 rounded-2xl px-2 transition cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {tx.type === "transfer" ? (
                            <div className="h-9 w-9 rounded-2xl flex items-center justify-center shrink-0 bg-transfer-soft text-transfer">
                              <ArrowLeftRight className="h-4 w-4" />
                            </div>
                          ) : category ? (
                            <div
                              className="h-9 w-9 rounded-2xl flex items-center justify-center shrink-0"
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
                            <div className="h-9 w-9 rounded-2xl flex items-center justify-center shrink-0 bg-surface-2 text-ink-3">
                              <Tag className="h-4 w-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-ink truncate">
                              {tx.type === "transfer"
                                ? `${wallet?.name ?? "Wallet"} → ${toWallet?.name ?? "Wallet"}`
                                : tx.note || category?.name || "Transaction"}
                            </p>
                            <p className="text-xs text-ink-2 truncate">
                              {tx.date} • {wallet?.name ?? "Wallet"}
                              {category ? ` • ${category.name}` : ""}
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

                  {recentTransactions.length === 0 && (
                    <p className="text-xs text-ink-3 py-8 text-center">
                      No transactions yet. Tap + to record your first entry.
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
    </>
  );
});
