"use client";

import React, { useState } from "react";
import { Trash2 } from "lucide-react";
import { useFinance } from "@/components/finance-provider";
import { AnimatedModal } from "@/components/animated-modal";
import {
  DEFAULT_BUDGET_MONTH,
  TOTAL_BUDGET_CATEGORY_ID,
  type Category,
} from "@/lib/types";

export interface BudgetModalDraft {
  editingBudgetId: string | null;
  categoryId: string;
  amount: string;
  isDefaultMonth: boolean;
}

interface BudgetFormBodyProps {
  draft: BudgetModalDraft;
  month: string;
  expenseCategories: Category[];
  onClose: () => void;
}

function BudgetFormBody({
  draft,
  month,
  expenseCategories,
  onClose,
}: BudgetFormBodyProps) {
  const { upsertBudget, deleteBudget } = useFinance();

  const [categoryId, setCategoryId] = useState(draft.categoryId);
  const [amount, setAmount] = useState(draft.amount);
  const [isDefaultMonth, setIsDefaultMonth] = useState(draft.isDefaultMonth);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    if (!draft.editingBudgetId) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setError(null);
    setDeleting(true);
    try {
      await deleteBudget(draft.editingBudgetId);
      onClose();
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
      const targetMonth = isDefaultMonth ? DEFAULT_BUDGET_MONTH : month;
      await upsertBudget(categoryId, targetMonth, num);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save budget");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <h2 className="text-lg font-extrabold text-ink text-center">
        {categoryId === TOTAL_BUDGET_CATEGORY_ID
          ? "Overall Monthly Cap"
          : draft.editingBudgetId
          ? "Edit Category Budget"
          : "Set Category Budget"}
      </h2>

      <form onSubmit={handleSubmit} className="space-y-4">
        {categoryId !== TOTAL_BUDGET_CATEGORY_ID && (
          <div>
            <label className="text-xs font-semibold text-ink-2">Category</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="mt-1 w-full rounded-2xl bg-surface-2 border border-line px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
            >
              {expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="text-xs font-semibold text-ink-2">
            Monthly Limit ({isDefaultMonth ? "Every month" : month})
          </label>
          <input
            type="number"
            min="1"
            step="any"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="2000000"
            className="mt-1 w-full rounded-2xl bg-surface-2 border border-line px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-accent"
          />
        </div>

        <label className="flex items-center gap-2.5 text-xs font-medium text-ink-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isDefaultMonth}
            onChange={(e) => setIsDefaultMonth(e.target.checked)}
            className="h-4 w-4 rounded accent-[var(--accent)]"
          />
          Apply to every month (default template)
        </label>

        {error && (
          <div className="rounded-2xl bg-expense-soft border border-expense/30 px-3 py-2 text-xs text-expense font-semibold">
            {error}
          </div>
        )}

        <div className="flex items-center gap-2.5 pt-1">
          {draft.editingBudgetId && (
            <button
              type="button"
              disabled={saving || deleting}
              onClick={handleDelete}
              className={`inline-flex items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-sm font-bold border transition cursor-pointer disabled:opacity-50 ${
                confirmDelete
                  ? "bg-expense border-expense text-white"
                  : "bg-expense-soft border-expense/30 text-expense"
              }`}
            >
              <Trash2 className="h-4 w-4" />
              {deleting ? "Deleting..." : confirmDelete ? "Confirm" : "Delete"}
            </button>
          )}
          <button
            type="submit"
            disabled={saving || deleting}
            className="flex-1 rounded-2xl bg-accent hover:bg-accent-hover disabled:opacity-50 text-accent-fg font-bold py-2.5 text-sm transition cursor-pointer"
          >
            {saving ? "Saving..." : "Save Budget"}
          </button>
        </div>
      </form>
    </>
  );
}

export interface BudgetFormModalProps {
  open: boolean;
  formKey: number;
  draft: BudgetModalDraft;
  month: string;
  expenseCategories: Category[];
  onClose: () => void;
}

export function BudgetFormModal({
  open,
  formKey,
  draft,
  month,
  expenseCategories,
  onClose,
}: BudgetFormModalProps) {
  return (
    <AnimatedModal
      open={open}
      onClose={onClose}
      panelClassName="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-surface border border-line p-6 shadow-2xl space-y-4"
    >
      <BudgetFormBody
        key={formKey}
        draft={draft}
        month={month}
        expenseCategories={expenseCategories}
        onClose={onClose}
      />
    </AnimatedModal>
  );
}
