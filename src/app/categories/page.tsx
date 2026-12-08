"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, Tag, Trash2, X } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useFinance } from "@/components/finance-provider";
import { useModalBackHandler } from "@/lib/use-modal-back";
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

export default function CategoriesPage() {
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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [deleteStep, setDeleteStep] = useState(false);
  const [deleteMode, setDeleteMode] = useState<"uncategorized" | "reassign">("uncategorized");
  const [reassignTargetId, setReassignTargetId] = useState("");
  const [deleting, setDeleting] = useState(false);

  useModalBackHandler(modalOpen, () => setModalOpen(false));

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
    setDeleteStep(false);
    setError(null);
    setModalOpen(true);
  }

  function openEdit(cat: Category) {
    setEditing(cat);
    setName(cat.name);
    setType(cat.type);
    setColor(cat.color || COLORS[0]);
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
        });
      } else {
        await addCategory(name.trim(), type, color);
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
    <AppShell>
      <div className="space-y-6 max-w-3xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/settings"
              aria-label="Back to Settings"
              className="rounded-xl p-2 bg-[#0f1624] border border-slate-800/80 text-slate-300 hover:text-white hover:bg-slate-800 transition"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">Categories</h1>
              <p className="text-sm text-slate-400">
                Rename, recolor, or clean up categories
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-4 py-2 text-sm transition cursor-pointer"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            New
          </button>
        </div>

        {/* Expense / Income Tabs */}
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#0f1624] p-1 border border-slate-800/80">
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
              className={`rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                activeTab === tab.id
                  ? "bg-slate-800 text-white shadow"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {tab.label} (
              {categories.filter((c) => c.type === tab.id).length})
            </button>
          ))}
        </div>

        {/* Category List */}
        <div className="rounded-2xl bg-[#0f1624] border border-slate-800/80 divide-y divide-slate-800/70">
          {visibleCategories.map((cat) => {
            const count = txCountByCategory.get(cat.id) ?? 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => openEdit(cat)}
                className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-800/25 active:bg-slate-800/40 active:scale-[0.99] transition cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: `${cat.color || "#64748b"}22`,
                      color: cat.color || "#94a3b8",
                    }}
                  >
                    <Tag className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">
                      {cat.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {count} transaction{count === 1 ? "" : "s"}
                    </p>
                  </div>
                </div>
                <span className="text-xs text-slate-500">Edit</span>
              </button>
            );
          })}

          {visibleCategories.length === 0 && (
            <div className="py-12 text-center text-sm text-slate-500">
              No {activeTab} categories yet.
            </div>
          )}
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4 animate-backdrop">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[#0f1624] border border-slate-800 p-6 shadow-2xl space-y-4 animate-sheet">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">
                {deleteStep
                  ? "Delete Category"
                  : editing
                  ? "Edit Category"
                  : "New Category"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {deleteStep && editing ? (
              <div className="space-y-4">
                <p className="text-xs text-slate-300 leading-relaxed">
                  <strong>{editing.name}</strong> is used by{" "}
                  <strong className="text-white">
                    {editingUsageCount} transaction
                    {editingUsageCount === 1 ? "" : "s"}
                  </strong>
                  . What should happen to those transactions?
                </p>

                <div className="space-y-2">
                  <label className="flex items-start gap-3 rounded-xl bg-[#090d16] border border-slate-800 p-3 cursor-pointer">
                    <input
                      type="radio"
                      name="deleteMode"
                      checked={deleteMode === "uncategorized"}
                      onChange={() => setDeleteMode("uncategorized")}
                      className="mt-0.5 accent-emerald-500"
                    />
                    <div>
                      <p className="text-sm font-medium text-white">
                        Leave as Uncategorized
                      </p>
                      <p className="text-xs text-slate-500">
                        Transactions remain intact without a category
                      </p>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-3 rounded-xl bg-[#090d16] border border-slate-800 p-3 ${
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
                      className="mt-0.5 accent-emerald-500"
                    />
                    <div className="flex-1 space-y-2">
                      <div>
                        <p className="text-sm font-medium text-white">
                          Reassign to another category
                        </p>
                        <p className="text-xs text-slate-500">
                          Move all {editingUsageCount} transaction
                          {editingUsageCount === 1 ? "" : "s"} to another{" "}
                          {editing.type} category
                        </p>
                      </div>

                      {deleteMode === "reassign" && reassignOptions.length > 0 && (
                        <select
                          value={reassignTargetId}
                          onChange={(e) => setReassignTargetId(e.target.value)}
                          className="w-full rounded-xl bg-[#0f1624] border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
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
                  <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
                    {error}
                  </div>
                )}

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDeleteStep(false)}
                    className="flex-1 rounded-xl bg-slate-800 hover:bg-slate-700 py-2.5 text-sm font-medium text-slate-200 transition cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleConfirmDelete}
                    className="flex-1 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-50 py-2.5 text-sm font-semibold text-white transition cursor-pointer"
                  >
                    {deleting ? "Deleting..." : "Confirm Delete"}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {!editing && (
                  <div>
                    <label className="text-xs font-medium text-slate-400">Type</label>
                    <select
                      value={type}
                      onChange={(e) => setType(e.target.value as CategoryType)}
                      className="mt-1 w-full rounded-xl bg-[#090d16] border border-slate-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                    >
                      <option value="expense">Expense</option>
                      <option value="income">Income</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="text-xs font-medium text-slate-400">
                    Category Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Groceries, Freelance"
                    className="mt-1 w-full rounded-xl bg-[#090d16] border border-slate-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-400">Color</label>
                  <div className="flex flex-wrap gap-2 mt-1.5">
                    {COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setColor(c)}
                        className={`h-7 w-7 rounded-full border-2 transition cursor-pointer ${
                          color === c ? "border-white scale-110" : "border-transparent"
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>

                {error && (
                  <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
                    {error}
                  </div>
                )}

                <div className="flex items-center gap-2.5 pt-1">
                  {editing && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setDeleteStep(true)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 px-4 py-2.5 text-sm font-semibold text-rose-300 transition cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold py-2.5 text-sm transition cursor-pointer"
                  >
                    {saving ? "Saving..." : editing ? "Save Changes" : "Create Category"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
