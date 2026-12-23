"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { useFinance } from "@/components/finance-provider";
import { AnimatedModal } from "@/components/animated-modal";
import {
  CATEGORY_ICONS,
  CategoryIcon,
  resolveCategoryIconKey,
} from "@/lib/category-icons";
import type { Category, CategoryType } from "@/lib/types";

const COLORS = [
  "#f97316",
  "#10b981",
  "#3b82f6",
  "#06b6d4",
  "#a855f7",
  "#ec4899",
  "#ef4444",
  "#eab308",
];

export interface CategoriesViewProps {
  onBack?: () => void;
}

export function CategoriesView({ onBack }: CategoriesViewProps = {}) {
  const {
    categories,
    transactions,
    addCategory,
    updateCategory,
    deleteCategory,
  } = useFinance();

  const [activeTab, setActiveTab] = useState<CategoryType>("expense");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<CategoryType>("expense");
  const [color, setColor] = useState(COLORS[0]);
  const [icon, setIcon] = useState("tag");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [deleteStep, setDeleteStep] = useState(false);
  const [deleteMode, setDeleteMode] = useState<"uncategorized" | "reassign">("uncategorized");
  const [reassignTargetId, setReassignTargetId] = useState("");
  const [deleting, setDeleting] = useState(false);

  const txCountByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of transactions) {
      if (t.category_id) {
        map.set(t.category_id, (map.get(t.category_id) ?? 0) + 1);
      }
    }
    return map;
  }, [transactions]);

  const visibleCategories = useMemo(
    () =>
      categories
        .filter((c) => c.type === activeTab)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [categories, activeTab]
  );

  const reassignOptions = useMemo(
    () =>
      editing
        ? categories
            .filter((c) => c.type === editing.type && c.id !== editing.id)
            .sort((a, b) => a.name.localeCompare(b.name))
        : [],
    [categories, editing]
  );

  function openNew() {
    setEditing(null);
    setName("");
    setType(activeTab);
    setColor(activeTab === "income" ? "#10b981" : "#f97316");
    setIcon(activeTab === "income" ? "coins" : "utensils");
    setDeleteStep(false);
    setError(null);
    setModalOpen(true);
  }

  function openEdit(cat: Category) {
    setEditing(cat);
    setName(cat.name);
    setType(cat.type);
    setColor(cat.color || COLORS[0]);
    setIcon(resolveCategoryIconKey(cat));
    setDeleteStep(false);
    setDeleteMode("uncategorized");
    const firstOther = categories.find(
      (c) => c.type === cat.type && c.id !== cat.id
    );
    setReassignTargetId(firstOther?.id ?? "");
    setError(null);
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setError(null);
    setSaving(true);
    try {
      if (editing) {
        await updateCategory(editing.id, {
          name: name.trim(),
          color,
          icon,
        });
      } else {
        await addCategory(name.trim(), type, color, icon);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save category");
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!editing) return;
    setError(null);
    setDeleting(true);
    try {
      const target =
        deleteMode === "reassign" && reassignTargetId ? reassignTargetId : null;
      await deleteCategory(editing.id, target);
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete category");
    } finally {
      setDeleting(false);
    }
  }

  const editingUsageCount = editing ? txCountByCategory.get(editing.id) ?? 0 : 0;

  return (
    <>
      <div className="space-y-5 max-w-3xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                aria-label="Back to Wallets"
                className="p-2 -ml-2 text-ink-2 hover:text-ink active:scale-95 transition cursor-pointer"
              >
                <ArrowLeft className="h-6 w-6" />
              </button>
            ) : (
              <Link
                href="/wallets/"
                aria-label="Back to Wallets"
                className="p-2 -ml-2 text-ink-2 hover:text-ink active:scale-95 transition"
              >
                <ArrowLeft className="h-6 w-6" />
              </Link>
            )}
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-ink">Categories</h1>
              <p className="text-sm text-ink-2">
                Rename, recolor, or customize icons
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-accent hover:bg-accent-hover text-accent-fg font-bold px-4 py-2 text-sm transition cursor-pointer"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            New
          </button>
        </div>

        {/* Expense / Income Tabs */}
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-surface p-1 border border-line/70 card-shadow">
          {(
            [
              { id: "expense", label: "Expense" },
              { id: "income", label: "Income" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-xl py-2 text-xs font-bold transition cursor-pointer ${
                activeTab === tab.id
                  ? "bg-accent-soft text-accent-ink border border-accent-border"
                  : "text-ink-2 hover:text-ink border border-transparent"
              }`}
            >
              {tab.label} (
              {categories.filter((c) => c.type === tab.id).length})
            </button>
          ))}
        </div>

        {/* Category List */}
        <div className="rounded-3xl bg-surface border border-line/60 card-shadow divide-y divide-line/60 overflow-hidden">
          {visibleCategories.map((cat) => {
            const count = txCountByCategory.get(cat.id) ?? 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => openEdit(cat)}
                className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-surface-2/60 active:bg-surface-2 active:scale-[0.99] transition cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="h-9 w-9 rounded-2xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: `${cat.color || "#8a928d"}22`,
                      color: cat.color || "#646e68",
                    }}
                  >
                    <CategoryIcon
                      name={resolveCategoryIconKey(cat)}
                      className="h-4 w-4"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-ink truncate">
                      {cat.name}
                    </p>
                    <p className="text-xs text-ink-3">
                      {count} transaction{count === 1 ? "" : "s"}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-ink-3">Edit</span>
              </button>
            );
          })}

          {visibleCategories.length === 0 && (
            <div className="py-12 text-center text-sm text-ink-3">
              No {activeTab} categories yet.
            </div>
          )}
        </div>
      </div>

      <AnimatedModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        panelClassName="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-surface border border-line p-6 shadow-2xl space-y-4"
      >
        <h2 className="text-lg font-extrabold text-ink text-center">
          {deleteStep
            ? "Delete Category"
            : editing
            ? "Edit Category"
            : "New Category"}
        </h2>

        {deleteStep && editing ? (
          <div className="space-y-4">
            <p className="text-xs text-ink-2 leading-relaxed">
              <strong className="text-ink">{editing.name}</strong> is used by{" "}
              <strong className="text-ink">
                {editingUsageCount} transaction
                {editingUsageCount === 1 ? "" : "s"}
              </strong>
              . What should happen to those transactions?
            </p>

            <div className="space-y-2">
              <label className="flex items-start gap-3 rounded-2xl bg-surface-2 border border-line p-3 cursor-pointer">
                <input
                  type="radio"
                  name="deleteMode"
                  checked={deleteMode === "uncategorized"}
                  onChange={() => setDeleteMode("uncategorized")}
                  className="mt-0.5 accent-[var(--accent)]"
                />
                <div>
                  <p className="text-sm font-bold text-ink">
                    Leave as Uncategorized
                  </p>
                  <p className="text-xs text-ink-3">
                    Transactions remain intact without a category
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 rounded-2xl bg-surface-2 border border-line p-3 ${
                  reassignOptions.length === 0
                    ? "opacity-45 cursor-not-allowed"
                    : "cursor-pointer"
                }`}
              >
                <input
                  type="radio"
                  name="deleteMode"
                  disabled={reassignOptions.length === 0}
                  checked={deleteMode === "reassign"}
                  onChange={() => setDeleteMode("reassign")}
                  className="mt-0.5 accent-[var(--accent)]"
                />
                <div className="flex-1 space-y-2">
                  <div>
                    <p className="text-sm font-bold text-ink">
                      Reassign to another category
                    </p>
                    <p className="text-xs text-ink-3">
                      Move all {editingUsageCount} transaction
                      {editingUsageCount === 1 ? "" : "s"} to another{" "}
                      {editing.type} category
                    </p>
                  </div>

                  {deleteMode === "reassign" && reassignOptions.length > 0 && (
                    <select
                      value={reassignTargetId}
                      onChange={(e) => setReassignTargetId(e.target.value)}
                      className="w-full rounded-2xl bg-surface border border-line px-3 py-2 text-sm text-ink focus:outline-none focus:border-accent"
                    >
                      {reassignOptions.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </label>
            </div>

            {error && (
              <div className="rounded-2xl bg-expense-soft border border-expense/30 px-3 py-2 text-xs text-expense font-semibold">
                {error}
              </div>
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteStep(false)}
                className="flex-1 rounded-2xl bg-surface-2 border border-line hover:opacity-90 py-2.5 text-sm font-bold text-ink transition cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="flex-1 rounded-2xl bg-expense hover:opacity-90 disabled:opacity-50 py-2.5 text-sm font-bold text-white transition cursor-pointer"
              >
                {deleting ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {!editing && (
              <div>
                <label className="text-xs font-semibold text-ink-2">Type</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as CategoryType)}
                  className="mt-1 w-full rounded-2xl bg-surface-2 border border-line px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
                >
                  <option value="expense">Expense</option>
                  <option value="income">Income</option>
                </select>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-ink-2">
                Category Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Groceries, Freelance"
                className="mt-1 w-full rounded-2xl bg-surface-2 border border-line px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-accent"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-ink-2">Color</label>
              <div className="flex flex-wrap gap-2 mt-1.5">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`h-7 w-7 rounded-full border-2 transition cursor-pointer ${
                      color === c ? "border-ink scale-110" : "border-transparent"
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-ink-2">Icon</label>
              <div className="mt-1.5 grid grid-cols-6 gap-2 max-h-44 overflow-y-auto pr-1">
                {CATEGORY_ICONS.map((entry) => {
                  const EntryIcon = entry.icon;
                  const selected = icon === entry.key;
                  return (
                    <button
                      key={entry.key}
                      type="button"
                      title={entry.label}
                      aria-label={entry.label}
                      onClick={() => setIcon(entry.key)}
                      style={
                        selected
                          ? {
                              backgroundColor: `${color}28`,
                              borderColor: color,
                              color,
                            }
                          : undefined
                      }
                      className={`h-10 rounded-2xl border flex items-center justify-center transition active:scale-95 cursor-pointer ${
                        selected
                          ? ""
                          : "bg-surface-2 border-line/70 text-ink-2 hover:text-ink hover:border-line-strong"
                      }`}
                    >
                      <EntryIcon className="h-4 w-4" />
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <div className="rounded-2xl bg-expense-soft border border-expense/30 px-3 py-2 text-xs text-expense font-semibold">
                {error}
              </div>
            )}

            <div className="flex items-center gap-2.5 pt-1">
              {editing && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setDeleteStep(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-expense-soft border border-expense/30 px-4 py-2.5 text-sm font-bold text-expense transition cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="flex-1 rounded-2xl bg-accent hover:bg-accent-hover disabled:opacity-50 text-accent-fg font-bold py-2.5 text-sm transition cursor-pointer"
              >
                {saving ? "Saving..." : editing ? "Save Changes" : "Create Category"}
              </button>
            </div>
          </form>
        )}
      </AnimatedModal>
    </>
  );
}
