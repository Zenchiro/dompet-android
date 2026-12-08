"use client";

import React, { useMemo, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight, Trash2, X } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useFinance } from "@/components/finance-provider";
import { formatCurrency } from "@/lib/currency";
import { AnimatedModal } from "@/components/animated-modal";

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

export default function BudgetsPage() {
  const { budgets, categories, transactions, currency, upsertBudget, deleteBudget } =
    useFinance();

  const [month, setMonth] = useState("");
  const [defaultMonth, setDefaultMonth] = useState("");
  const [calendarOpen, setCalendarOpen] = useState(false);

  React.useEffect(() => {
    const id = requestAnimationFrame(() => {
      const d = new Date();
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      setDefaultMonth(ym);
      setMonth(ym);
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const selectedYear = month ? Number(month.slice(0, 4)) : 0;
  const selectedMonthNum = month ? Number(month.slice(5, 7)) : 1;

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    if (selectedYear) years.add(selectedYear);
    for (const b of budgets) {
      const y = Number(b.month.slice(0, 4));
      if (Number.isFinite(y) && y > 1900) years.add(y);
    }
    for (const t of transactions) {
      const y = Number(t.date.slice(0, 4));
      if (Number.isFinite(y) && y > 1900) years.add(y);
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [budgets, transactions, selectedYear]);

  function shiftMonth(delta: number) {
    if (!month) return;
    const d = new Date(selectedYear, selectedMonthNum - 1 + delta, 1);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }

  const isCustomMonth = Boolean(defaultMonth && month && month !== defaultMonth);
  const selectedMonthLabel = month
    ? new Date(selectedYear, selectedMonthNum - 1, 1).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      })
    : "this month";

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === "expense"),
    [categories]
  );

  const catMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const spentByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of transactions) {
      if (t.type === "expense" && t.date.startsWith(month) && t.category_id) {
        map.set(t.category_id, (map.get(t.category_id) ?? 0) + t.amount);
      }
    }
    return map;
  }, [transactions, month]);

  const monthBudgets = useMemo(
    () =>
      budgets
        .filter((b) => b.month === month)
        .map((b) => {
          const spent = spentByCategory.get(b.category_id) ?? 0;
          const pct = Math.round((spent / b.amount) * 100);
          const cat = catMap.get(b.category_id);
          return { ...b, spent, pct, category: cat };
        })
        .sort((a, b) => b.pct - a.pct),
    [budgets, month, spentByCategory, catMap]
  );

  const totalBudgeted = monthBudgets.reduce((s, b) => s + b.amount, 0);
  const totalSpent = monthBudgets.reduce((s, b) => s + b.spent, 0);
  const totalPct = totalBudgeted > 0 ? Math.round((totalSpent / totalBudgeted) * 100) : 0;

  function openNew() {
    setEditingBudgetId(null);
    setCategoryId(expenseCategories[0]?.id ?? "");
    setAmount("");
    setConfirmDelete(false);
    setError(null);
    setModalOpen(true);
  }

  function openEdit(b: { id: string; category_id: string; amount: number }) {
    setEditingBudgetId(b.id);
    setCategoryId(b.category_id);
    setAmount(String(b.amount));
    setConfirmDelete(false);
    setError(null);
    setModalOpen(true);
  }

  async function handleDelete() {
    if (!editingBudgetId) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setError(null);
    setDeleting(true);
    try {
      await deleteBudget(editingBudgetId);
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete budget");
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const num = Number(amount);
    if (!categoryId || !Number.isFinite(num) || num <= 0) return;
    setError(null);
    setSaving(true);
    try {
      await upsertBudget(categoryId, month, num);
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save budget");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell onFabClick={openNew} fabLabel="Set budget">
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Budgets</h1>
            <p className="text-sm text-slate-400">
              Spending limits for {selectedMonthLabel}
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
                  setMonth(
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
                  setMonth(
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
                onClick={() => setMonth(defaultMonth)}
                className="rounded-xl px-3 py-2 text-xs font-medium bg-[#090d16] border border-slate-800 text-emerald-300 hover:bg-slate-800 transition cursor-pointer"
              >
                Back to This Month
              </button>
            )}
          </div>
        )}

        {/* Overall Summary */}
        <div className="rounded-2xl bg-[#0f1624] border border-slate-800/80 p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-slate-400">Total Monthly Budget</p>
              <p className="text-2xl font-bold text-white font-mono tabular-nums mt-1">
                {formatCurrency(totalSpent, currency)}
              </p>
              <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                of {formatCurrency(totalBudgeted, currency)}
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
                totalPct > 100
                  ? "bg-rose-500/15 text-rose-300"
                  : totalPct >= 80
                  ? "bg-amber-500/15 text-amber-300"
                  : "bg-emerald-500/15 text-emerald-300"
              }`}
            >
              {totalPct}% used
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-[#090d16] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ease-out ${
                totalPct > 100
                  ? "bg-rose-500"
                  : totalPct >= 80
                  ? "bg-amber-500"
                  : "bg-emerald-500"
              }`}
              style={{ width: `${Math.min(100, totalPct)}%` }}
            />
          </div>
        </div>

        {/* Category Budgets */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {monthBudgets.map((b) => {
            const over = b.pct > 100;
            const warn = b.pct >= 80 && !over;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => openEdit(b)}
                className="w-full text-left rounded-2xl bg-[#0f1624] border border-slate-800/80 hover:border-slate-700/80 active:scale-[0.99] p-5 space-y-3 transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: b.category?.color ?? "#64748b" }}
                    />
                    <span className="text-sm font-semibold text-white truncate">
                      {b.category?.name ?? "Category"}
                    </span>
                  </div>
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                      over
                        ? "bg-rose-500/15 text-rose-300"
                        : warn
                        ? "bg-amber-500/15 text-amber-300"
                        : "bg-emerald-500/15 text-emerald-300"
                    }`}
                  >
                    {over ? "Over Budget" : warn ? "Near Limit" : "On Track"} ({b.pct}%)
                  </span>
                </div>

                <div className="h-2 w-full rounded-full bg-[#090d16] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ease-out ${
                      over ? "bg-rose-500" : warn ? "bg-amber-500" : "bg-emerald-500"
                    }`}
                    style={{ width: `${Math.min(100, b.pct)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs text-slate-400 font-mono tabular-nums">
                  <span>Spent: {formatCurrency(b.spent, currency)}</span>
                  <span>Limit: {formatCurrency(b.amount, currency)}</span>
                </div>
              </button>
            );
          })}

          {monthBudgets.length === 0 && (
            <div className="md:col-span-2 rounded-2xl bg-[#0f1624] border border-slate-800/80 py-12 text-center text-sm text-slate-500">
              No budgets set for {month}. Tap the + button to add one.
            </div>
          )}
        </div>
      </div>

      <AnimatedModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        panelClassName="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[#0f1624] border border-slate-800 p-6 shadow-2xl space-y-4"
      >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">
                {editingBudgetId ? "Edit Category Budget" : "Set Category Budget"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-medium text-slate-400">Category</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="mt-1 w-full rounded-xl bg-[#090d16] border border-slate-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  {expenseCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-400">
                  Monthly Limit ({month})
                </label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="2000000"
                  className="mt-1 w-full rounded-xl bg-[#090d16] border border-slate-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              {error && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
                  {error}
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-1">
                {editingBudgetId && (
                  <button
                    type="button"
                    disabled={saving || deleting}
                    onClick={handleDelete}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold border transition cursor-pointer disabled:opacity-50 ${
                      confirmDelete
                        ? "bg-rose-500 hover:bg-rose-400 border-rose-500 text-white"
                        : "bg-rose-500/10 hover:bg-rose-500/20 border-rose-500/30 text-rose-300"
                    }`}
                  >
                    <Trash2 className="h-4 w-4" />
                    {deleting ? "Deleting..." : confirmDelete ? "Confirm" : "Delete"}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving || deleting}
                  className="flex-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold py-2.5 text-sm transition cursor-pointer"
                >
                  {saving ? "Saving..." : "Save Budget"}
                </button>
              </div>
            </form>
      </AnimatedModal>
    </AppShell>
  );
}
