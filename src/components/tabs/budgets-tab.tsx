"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Calendar } from "lucide-react";
import { useFinance } from "@/components/finance-provider";
import { formatCurrency } from "@/lib/currency";
import {
  formatCycleRange,
  getCurrentCycleMonth,
  getCycleDayPct,
  getCycleRange,
  isDateInCycle,
} from "@/lib/billing-cycle";
import { resolveMonthBudgets, roundMoney, sumMoney } from "@/lib/finance-math";
import { CategoryIcon, resolveCategoryIconKey } from "@/lib/category-icons";
import { DEFAULT_BUDGET_MONTH, TOTAL_BUDGET_CATEGORY_ID } from "@/lib/types";
import {
  BudgetFormModal,
  type BudgetModalDraft,
} from "@/components/budget-form-modal";
import { MonthPickerBar } from "@/components/month-picker";
import { CollapsiblePanel } from "@/components/collapsible-panel";

export interface BudgetsTabProps {
  fabActionRef: React.MutableRefObject<(() => void) | null>;
}

export const BudgetsTab = React.memo(function BudgetsTab({ fabActionRef }: BudgetsTabProps) {
  const {
    budgets,
    categories,
    categoryMap,
    transactions,
    currency,
    monthStartDay,
  } = useFinance();

  const [month, setMonth] = useState(() =>
    getCurrentCycleMonth(new Date(), monthStartDay)
  );
  const [defaultMonth, setDefaultMonth] = useState(() =>
    getCurrentCycleMonth(new Date(), monthStartDay)
  );
  const [todayDayPct, setTodayDayPct] = useState<number | null>(() => {
    const now = new Date();
    const ym = getCurrentCycleMonth(now, monthStartDay);
    return getCycleDayPct(now, getCycleRange(ym, monthStartDay));
  });
  const [calendarOpen, setCalendarOpen] = useState(false);
  const prevMonthStartDayRef = useRef(monthStartDay);

  React.useEffect(() => {
    if (prevMonthStartDayRef.current === monthStartDay) return;
    prevMonthStartDayRef.current = monthStartDay;
    const now = new Date();
    const ym = getCurrentCycleMonth(now, monthStartDay);
    const range = getCycleRange(ym, monthStartDay);
    setDefaultMonth(ym);
    setMonth(ym);
    setTodayDayPct(getCycleDayPct(now, range));
  }, [monthStartDay]);

  const isCustomMonth = Boolean(defaultMonth && month && month !== defaultMonth);
  const showTodayMarker = Boolean(todayDayPct !== null && month && month === defaultMonth);

  const [modalOpen, setModalOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [modalDraft, setModalDraft] = useState<BudgetModalDraft>({
    editingBudgetId: null,
    categoryId: "",
    amount: "",
    isDefaultMonth: true,
  });

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === "expense"),
    [categories]
  );

  const activeCycleRange = useMemo(
    () => (month ? getCycleRange(month, monthStartDay) : null),
    [month, monthStartDay]
  );

  const { spentByCategory, totalAllExpense } = useMemo(() => {
    const map = new Map<string, number>();
    let allExp = 0;
    if (!activeCycleRange) return { spentByCategory: map, totalAllExpense: 0 };
    for (const t of transactions) {
      if (t.exclude_from_stats || t.type !== "expense" || !isDateInCycle(t.date, activeCycleRange)) {
        continue;
      }
      allExp += t.amount;
      if (t.category_id) {
        map.set(t.category_id, roundMoney((map.get(t.category_id) ?? 0) + t.amount, currency));
      }
    }
    return { spentByCategory: map, totalAllExpense: roundMoney(allExp, currency) };
  }, [transactions, activeCycleRange, currency]);

  const { monthBudgets, totalBudget } = useMemo(() => {
    const { categoryBudgets, totalBudget: tb } = resolveMonthBudgets(budgets, month);
    const list = categoryBudgets
      .map((b) => {
        const spent = spentByCategory.get(b.category_id) ?? 0;
        const pct = Math.round((spent / b.amount) * 100);
        const cat = categoryMap.get(b.category_id);
        return { ...b, spent, pct, category: cat };
      })
      .sort((a, b) => b.pct - a.pct);
    return { monthBudgets: list, totalBudget: tb };
  }, [budgets, month, spentByCategory, categoryMap]);

  const totalBudgeted = totalBudget
    ? totalBudget.amount
    : sumMoney(monthBudgets.map((b) => b.amount), currency);
  const totalSpent = totalBudget
    ? totalAllExpense
    : sumMoney(monthBudgets.map((b) => b.spent), currency);
  const totalPct = totalBudgeted > 0 ? Math.round((totalSpent / totalBudgeted) * 100) : 0;

  function openNew() {
    setModalDraft({
      editingBudgetId: null,
      categoryId: expenseCategories[0]?.id ?? "",
      amount: "",
      isDefaultMonth: true,
    });
    setFormKey((k) => k + 1);
    setModalOpen(true);
  }

  useEffect(() => {
    fabActionRef.current = openNew;
  });

  function openEdit(b: { id: string; category_id: string; amount: number; month: string }) {
    setModalDraft({
      editingBudgetId: b.id,
      categoryId: b.category_id,
      amount: String(b.amount),
      isDefaultMonth: b.month === DEFAULT_BUDGET_MONTH,
    });
    setFormKey((k) => k + 1);
    setModalOpen(true);
  }

  function openOverallCap() {
    if (totalBudget) {
      openEdit(totalBudget);
      return;
    }
    setModalDraft({
      editingBudgetId: null,
      categoryId: TOTAL_BUDGET_CATEGORY_ID,
      amount: "",
      isDefaultMonth: true,
    });
    setFormKey((k) => k + 1);
    setModalOpen(true);
  }

  return (
    <>
      <div className="max-w-6xl mx-auto px-5 py-4 sm:p-6 lg:p-8 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">Budgets</h1>
            <p className="text-sm text-ink-2">
              {activeCycleRange ? formatCycleRange(activeCycleRange) : ""}
            </p>
          </div>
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
        </div>

        {/* Collapsible Month / Year Picker */}
        <CollapsiblePanel open={calendarOpen}>
          <MonthPickerBar
            value={month}
            onChange={setMonth}
          />
        </CollapsiblePanel>

        {/* Overall Summary (tappable to set/edit Overall Monthly Cap) */}
        <div
          role="button"
          tabIndex={0}
          onClick={openOverallCap}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              openOverallCap();
            }
          }}
          className="rounded-3xl bg-surface border border-line/60 hover:border-line-strong card-shadow active:scale-[0.99] p-5 space-y-3 transition cursor-pointer"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink-2">
                {totalBudget ? "Overall Monthly Cap" : "Total Monthly Budget"}
              </p>
              <p className="text-2xl font-extrabold text-ink font-mono tabular-nums mt-1">
                {formatCurrency(totalSpent, currency)}
              </p>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono tabular-nums mt-0.5">
                <span className="text-ink-2">
                  of {formatCurrency(totalBudgeted, currency)}
                </span>
                {totalBudgeted > 0 && (
                  <span
                    className={
                      totalBudgeted - totalSpent >= 0
                        ? "text-income font-semibold"
                        : "text-expense font-semibold"
                    }
                  >
                    •{" "}
                    {totalBudgeted - totalSpent >= 0
                      ? `${formatCurrency(totalBudgeted - totalSpent, currency)} left`
                      : `Over by ${formatCurrency(totalSpent - totalBudgeted, currency)}`}
                  </span>
                )}
              </div>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold whitespace-nowrap shrink-0 ${
                totalPct > 100
                  ? "bg-expense-soft text-expense"
                  : totalPct >= 80
                  ? "bg-warning-soft text-warning"
                  : "bg-accent-soft text-accent-ink"
              }`}
            >
              {totalPct}% used
            </span>
          </div>

          <div className={showTodayMarker ? "pt-6 relative" : "relative"}>
            {showTodayMarker && todayDayPct !== null && (
              <div
                style={{ left: `clamp(24px, ${todayDayPct}%, calc(100% - 24px))` }}
                className="absolute top-0 -translate-x-1/2 flex flex-col items-center pointer-events-none"
              >
                <span className="rounded-md bg-accent px-2 py-0.5 text-[10px] font-bold text-accent-fg shadow">
                  Today
                </span>
                <span className="w-0 h-0 border-x-4 border-x-transparent border-t-4 border-t-accent" />
              </div>
            )}
            <div className="relative h-3 w-full rounded-full bg-surface-2 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ease-out ${
                  totalPct > 100
                    ? "bg-expense"
                    : totalPct >= 80
                    ? "bg-warning"
                    : "bg-accent"
                }`}
                style={{ width: `${Math.min(100, totalPct)}%` }}
              />
              {showTodayMarker && todayDayPct !== null && (
                <div
                  style={{ left: `${todayDayPct}%` }}
                  className="absolute inset-y-0 w-0.5 bg-ink/80 pointer-events-none"
                />
              )}
            </div>
          </div>
        </div>

        {/* Category Budgets */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {monthBudgets.map((b) => {
            const over = b.pct > 100;
            const warn = b.pct >= 80 && !over;
            const remaining = b.amount - b.spent;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => openEdit(b)}
                className="w-full text-left rounded-3xl bg-surface border border-line/60 hover:border-line-strong card-shadow active:scale-[0.99] p-5 space-y-3 transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="h-8 w-8 rounded-2xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${b.category?.color ?? "#8a928d"}22`,
                        color: b.category?.color ?? "#646e68",
                      }}
                    >
                      <CategoryIcon
                        name={resolveCategoryIconKey(b.category)}
                        className="h-4 w-4"
                      />
                    </div>
                    <span className="text-sm font-bold text-ink truncate">
                      {b.category?.name ?? "Category"}
                    </span>
                    {b.month === DEFAULT_BUDGET_MONTH && (
                      <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-semibold text-ink-3 shrink-0">
                        Default
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-xs font-bold px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                      over
                        ? "bg-expense-soft text-expense"
                        : warn
                        ? "bg-warning-soft text-warning"
                        : "bg-accent-soft text-accent-ink"
                    }`}
                  >
                    {over ? "Over Budget" : warn ? "Near Limit" : "On Track"} ({b.pct}%)
                  </span>
                </div>

                <div className="relative h-2.5 w-full rounded-full bg-surface-2 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ease-out ${
                      over ? "bg-expense" : warn ? "bg-warning" : "bg-accent"
                    }`}
                    style={{ width: `${Math.min(100, b.pct)}%` }}
                  />
                  {showTodayMarker && todayDayPct !== null && (
                    <div
                      style={{ left: `${todayDayPct}%` }}
                      className="absolute inset-y-0 w-0.5 bg-ink/75 pointer-events-none"
                    />
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums">
                  <span className="text-ink-2 truncate">
                    {formatCurrency(b.spent, currency)} / {formatCurrency(b.amount, currency)}
                  </span>
                  <span
                    className={`shrink-0 font-bold ${
                      remaining >= 0 ? "text-income" : "text-expense"
                    }`}
                  >
                    {remaining >= 0
                      ? `${formatCurrency(remaining, currency)} left`
                      : `Over ${formatCurrency(Math.abs(remaining), currency)}`}
                  </span>
                </div>
              </button>
            );
          })}

          {monthBudgets.length === 0 && (
            <div className="md:col-span-2 rounded-3xl bg-surface border border-line/60 card-shadow py-12 text-center text-sm text-ink-3">
              No budgets set for {month}. Tap the + button to add one.
            </div>
          )}
        </div>
      </div>

      <BudgetFormModal
        open={modalOpen}
        formKey={formKey}
        draft={modalDraft}
        month={month}
        expenseCategories={expenseCategories}
        onClose={() => setModalOpen(false)}
      />
    </>
  );
});
