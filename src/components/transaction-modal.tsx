"use client";

import React, { useMemo, useState } from "react";
import { Copy, Plus, Trash2, X } from "lucide-react";
import { useFinance } from "./finance-provider";
import { getCurrencyMeta } from "@/lib/currency";
import { useModalBackHandler } from "@/lib/use-modal-back";
import type { Transaction, TransactionType } from "@/lib/types";

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  editing?: Transaction | null;
}

export function TransactionModal({ open, onClose, editing }: TransactionModalProps) {
  if (!open) return null;
  return (
    <TransactionModalInner
      key={editing?.id ?? "new"}
      onClose={onClose}
      editing={editing}
    />
  );
}

function TransactionModalInner({
  onClose,
  editing,
}: {
  onClose: () => void;
  editing?: Transaction | null;
}) {
  const {
    wallets,
    categories,
    transactions,
    currency,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    addCategory,
  } = useFinance();

  useModalBackHandler(true, onClose);

  const activeWallets = wallets.filter((w) => !w.is_archived);

  const [type, setType] = useState<TransactionType>(editing?.type ?? "expense");
  const [amount, setAmount] = useState(editing ? String(editing.amount) : "");
  const [walletId, setWalletId] = useState(
    editing?.wallet_id ?? activeWallets[0]?.id ?? ""
  );
  const [toWalletId, setToWalletId] = useState(
    editing?.to_wallet_id ?? activeWallets[1]?.id ?? ""
  );
  const [categoryId, setCategoryId] = useState(
    editing?.category_id ??
      categories.find((c) => c.type === "expense")?.id ??
      ""
  );
  const [date, setDate] = useState(
    () => editing?.date ?? new Date().toISOString().slice(0, 10)
  );
  const [note, setNote] = useState(editing?.note ?? "");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [newCatOpen, setNewCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");

  const filteredCategories = useMemo(
    () =>
      categories.filter(
        (c) => c.type === (type === "income" ? "income" : "expense")
      ),
    [categories, type]
  );

  const quickWallets = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of transactions.slice(0, 200)) {
      counts.set(t.wallet_id, (counts.get(t.wallet_id) ?? 0) + 1);
    }
    return [...activeWallets]
      .sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0))
      .slice(0, 6);
  }, [activeWallets, transactions]);

  const quickCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of transactions.slice(0, 200)) {
      if (t.category_id) {
        counts.set(t.category_id, (counts.get(t.category_id) ?? 0) + 1);
      }
    }
    return [...filteredCategories]
      .sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0))
      .slice(0, 8);
  }, [filteredCategories, transactions]);

  const currencyMeta = getCurrencyMeta(currency);

  function handleTypeChange(nextType: TransactionType) {
    setType(nextType);
    if (nextType !== "transfer") {
      const nextCats = categories.filter((c) => c.type === nextType);
      if (!nextCats.some((c) => c.id === categoryId)) {
        setCategoryId(nextCats[0]?.id ?? "");
      }
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError("Please enter a valid positive amount.");
      return;
    }
    if (!walletId) {
      setError("Please select a wallet.");
      return;
    }
    if (type === "transfer") {
      if (!toWalletId || toWalletId === walletId) {
        setError("Select a different destination wallet for transfer.");
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        type,
        amount: numAmount,
        wallet_id: walletId,
        to_wallet_id: type === "transfer" ? toWalletId : null,
        category_id: type === "transfer" ? null : categoryId || null,
        note: note.trim(),
        date,
      };
      if (editing) {
        await updateTransaction(editing.id, payload);
      } else {
        await addTransaction(payload);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save transaction");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!editing) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setError(null);
    setDeleting(true);
    try {
      await deleteTransaction(editing.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete transaction");
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  }

  async function handleDuplicate() {
    if (!editing) return;
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0 || !walletId) return;
    setError(null);
    setSaving(true);
    try {
      await addTransaction({
        type,
        amount: numAmount,
        wallet_id: walletId,
        to_wallet_id: type === "transfer" ? toWalletId : null,
        category_id: type === "transfer" ? null : categoryId || null,
        note: note.trim(),
        date: new Date().toISOString().slice(0, 10),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to duplicate transaction");
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickCategory() {
    if (!newCatName.trim()) return;
    const catType = type === "income" ? "income" : "expense";
    await addCategory(
      newCatName.trim(),
      catType,
      catType === "income" ? "#10b981" : "#f97316"
    );
    setNewCatName("");
    setNewCatOpen(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4 animate-backdrop">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[#0f1624] border border-slate-800 p-5 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto animate-sheet">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white">
            {editing ? "Edit Transaction" : "New Transaction"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Type Switcher */}
        <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#090d16] p-1 border border-slate-800 mb-4">
          {(
            [
              { id: "expense", label: "Expense", active: "bg-rose-500/20 text-rose-300 border border-rose-500/30" },
              { id: "income", label: "Income", active: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" },
              { id: "transfer", label: "Transfer", active: "bg-sky-500/20 text-sky-300 border border-sky-500/30" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleTypeChange(t.id)}
              className={`rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                type === t.id ? t.active : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Amount */}
          <div>
            <label className="text-xs font-medium text-slate-400">
              Amount ({currencyMeta.code})
            </label>
            <div className="relative mt-1">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                {currencyMeta.symbol}
              </span>
              <input
                type="number"
                step="any"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl bg-[#090d16] border border-slate-800 pl-12 pr-4 py-3 text-xl font-bold text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Wallet(s) */}
          <div className={type === "transfer" ? "grid grid-cols-2 gap-3" : "space-y-2"}>
            <div>
              <label className="text-xs font-medium text-slate-400">
                {type === "transfer" ? "From Wallet" : "Wallet"}
              </label>
              {type !== "transfer" && quickWallets.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-1.5 mb-2">
                  {quickWallets.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setWalletId(w.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border transition active:scale-95 cursor-pointer ${
                        walletId === w.id
                          ? "bg-emerald-500/20 border-emerald-500/45 text-emerald-200"
                          : "bg-[#090d16] border-slate-800 text-slate-300 hover:border-slate-700"
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: w.color }}
                      />
                      {w.name}
                    </button>
                  ))}
                </div>
              )}
              <select
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                className="mt-1 w-full rounded-xl bg-[#090d16] border border-slate-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
              >
                {activeWallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            {type === "transfer" && (
              <div>
                <label className="text-xs font-medium text-slate-400">To Wallet</label>
                <select
                  value={toWalletId}
                  onChange={(e) => setToWalletId(e.target.value)}
                  className="mt-1 w-full rounded-xl bg-[#090d16] border border-slate-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="">Select destination</option>
                  {activeWallets
                    .filter((w) => w.id !== walletId)
                    .map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                </select>
              </div>
            )}
          </div>

          {/* Category */}
          {type !== "transfer" && (
            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-400">Category</label>
                <button
                  type="button"
                  onClick={() => setNewCatOpen((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300"
                >
                  <Plus className="h-3 w-3" />
                  New category
                </button>
              </div>
              {newCatOpen && (
                <div className="mt-1.5 flex gap-2">
                  <input
                    type="text"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="Category name"
                    className="flex-1 rounded-xl bg-[#090d16] border border-slate-800 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={handleQuickCategory}
                    className="rounded-xl bg-emerald-500/20 border border-emerald-500/30 px-3 py-1.5 text-xs font-medium text-emerald-300"
                  >
                    Add
                  </button>
                </div>
              )}
              {quickCategories.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-1.5 mb-2">
                  {quickCategories.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCategoryId(c.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border transition active:scale-95 cursor-pointer ${
                        categoryId === c.id
                          ? "bg-emerald-500/20 border-emerald-500/45 text-emerald-200"
                          : "bg-[#090d16] border-slate-800 text-slate-300 hover:border-slate-700"
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: c.color }}
                      />
                      {c.name}
                    </button>
                  ))}
                </div>
              )}
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 w-full rounded-xl bg-[#090d16] border border-slate-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="">Uncategorized</option>
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Date & Note */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-400">Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full rounded-xl bg-[#090d16] border border-slate-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-400">Note</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional note..."
                className="mt-1 w-full rounded-xl bg-[#090d16] border border-slate-800 px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            {editing && (
              <>
                <button
                  type="button"
                  disabled={saving || deleting}
                  onClick={handleDelete}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-3 text-sm font-semibold border transition cursor-pointer disabled:opacity-50 ${
                    confirmDelete
                      ? "bg-rose-500 hover:bg-rose-400 border-rose-500 text-white"
                      : "bg-rose-500/10 hover:bg-rose-500/20 border-rose-500/30 text-rose-300"
                  }`}
                >
                  <Trash2 className="h-4 w-4" />
                  {deleting ? "..." : confirmDelete ? "Confirm" : "Delete"}
                </button>
                <button
                  type="button"
                  disabled={saving || deleting}
                  onClick={handleDuplicate}
                  title="Duplicate with today's date"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-3 text-sm font-semibold border border-slate-700 bg-[#090d16] hover:bg-slate-800 text-slate-200 transition cursor-pointer disabled:opacity-50"
                >
                  <Copy className="h-4 w-4" />
                  <span className="hidden sm:inline">Duplicate</span>
                </button>
              </>
            )}
            <button
              type="submit"
              disabled={saving || deleting}
              className="flex-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold py-3 text-sm transition cursor-pointer"
            >
              {saving ? "Saving..." : editing ? "Save Changes" : "Add Transaction"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
