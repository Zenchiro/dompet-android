"use client";

import React, { useMemo, useState } from "react";
import { Calendar, ChevronRight, Copy, Trash2, X } from "lucide-react";
import { useFinance } from "./finance-provider";
import { formatCurrency, getCurrencyMeta } from "@/lib/currency";
import { AnimatedModal } from "./animated-modal";
import {
  AmountKeypadSheet,
  DatePickerSheet,
  OptionPickerSheet,
} from "./transaction-pickers";
import type { Transaction, TransactionType } from "@/lib/types";

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  editing?: Transaction | null;
}

type ActivePicker = null | "date" | "wallet" | "toWallet" | "category" | "amount";

function formatDisplayDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function TransactionModal({ open, onClose, editing }: TransactionModalProps) {
  return (
    <AnimatedModal
      open={open}
      onClose={onClose}
      panelClassName="w-full sm:max-w-md h-[100dvh] sm:h-[680px] flex flex-col rounded-none sm:rounded-2xl bg-[#0f1624] border-0 sm:border sm:border-slate-800 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:p-5 shadow-2xl overflow-hidden"
    >
      <TransactionModalInner
        key={editing?.id ?? "new"}
        onClose={onClose}
        editing={editing}
      />
    </AnimatedModal>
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
    currency,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    addCategory,
  } = useFinance();

  const activeWallets = useMemo(
    () => wallets.filter((w) => !w.is_archived),
    [wallets]
  );

  const isNew = !editing;

  const [type, setType] = useState<TransactionType>(editing?.type ?? "expense");
  const [date, setDate] = useState(
    () => editing?.date ?? new Date().toISOString().slice(0, 10)
  );
  const [walletId, setWalletId] = useState(
    editing?.wallet_id ?? activeWallets[0]?.id ?? ""
  );
  const [toWalletId, setToWalletId] = useState(
    editing?.to_wallet_id ?? activeWallets[1]?.id ?? ""
  );
  const [categoryId, setCategoryId] = useState(
    editing?.category_id ?? ""
  );
  const [amount, setAmount] = useState(editing ? String(editing.amount) : "");
  const [note, setNote] = useState(editing?.note ?? "");

  // New transactions auto-open Account picker; Edit opens form directly
  const [activePicker, setActivePicker] = useState<ActivePicker>(
    isNew ? "wallet" : null
  );
  const [autoAdvance, setAutoAdvance] = useState(isNew);

  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredCategories = useMemo(
    () =>
      categories
        .filter((c) => c.type === (type === "income" ? "income" : "expense"))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [categories, type]
  );

  const selectedWallet = activeWallets.find((w) => w.id === walletId);
  const selectedToWallet = activeWallets.find((w) => w.id === toWalletId);
  const selectedCategory = filteredCategories.find((c) => c.id === categoryId);
  const currencyMeta = getCurrencyMeta(currency);

  function handleTypeChange(nextType: TransactionType) {
    setType(nextType);
    if (nextType !== "transfer") {
      const nextCats = categories.filter((c) => c.type === nextType);
      if (!nextCats.some((c) => c.id === categoryId)) {
        setCategoryId("");
      }
    }
  }

  function handleSelectWallet(id: string) {
    setWalletId(id);
    if (toWalletId === id) {
      const other = activeWallets.find((w) => w.id !== id);
      setToWalletId(other?.id ?? "");
    }
    if (autoAdvance) {
      setActivePicker(type === "transfer" ? "toWallet" : "category");
    } else {
      setActivePicker(null);
    }
  }

  function handleSelectToWallet(id: string) {
    setToWalletId(id);
    if (autoAdvance) {
      setActivePicker("amount");
    } else {
      setActivePicker(null);
    }
  }

  function handleSelectCategory(id: string) {
    setCategoryId(id);
    if (autoAdvance) {
      setActivePicker("amount");
    } else {
      setActivePicker(null);
    }
  }

  function handleAmountDone() {
    setAutoAdvance(false);
    setActivePicker(null);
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
      setError("Please select an account.");
      return;
    }
    if (type === "transfer") {
      if (!toWalletId || toWalletId === walletId) {
        setError("Select a different destination account for transfer.");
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

  const formattedAmount =
    amount && Number.isFinite(Number(amount)) && Number(amount) > 0
      ? formatCurrency(Number(amount), currency)
      : `${currencyMeta.symbol} 0`;

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Top Pinned Form Section */}
      <div className="shrink-0">
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-white">
            {editing ? "Edit Transaction" : "New Transaction"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Type Switcher */}
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#090d16] p-1 border border-slate-800 mb-3">
          {(
            [
              {
                id: "expense",
                label: "Expense",
                active: "bg-rose-500/20 text-rose-300 border border-rose-500/30",
              },
              {
                id: "income",
                label: "Income",
                active: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30",
              },
              {
                id: "transfer",
                label: "Transfer",
                active: "bg-sky-500/20 text-sky-300 border border-sky-500/30",
              },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleTypeChange(t.id)}
              className={`rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer ${
                type === t.id ? t.active : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-2">
          {/* 1. Date */}
          <button
            type="button"
            onClick={() => {
              setAutoAdvance(false);
              setActivePicker((p) => (p === "date" ? null : "date"));
            }}
            className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-left border transition cursor-pointer ${
              activePicker === "date"
                ? "bg-emerald-500/10 border-emerald-500/50"
                : "bg-[#090d16] border-slate-800 hover:border-slate-700"
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-medium text-slate-500 w-16 shrink-0">
                Date
              </span>
              <span className="text-xs font-medium text-white truncate">
                {formatDisplayDate(date)}
              </span>
            </div>
            <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          </button>

          {/* 2. Account (& To Account for Transfer) */}
          <div className={type === "transfer" ? "grid grid-cols-2 gap-2" : ""}>
            <button
              type="button"
              onClick={() => {
                setAutoAdvance(false);
                setActivePicker((p) => (p === "wallet" ? null : "wallet"));
              }}
              className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left border transition cursor-pointer ${
                activePicker === "wallet"
                  ? "bg-emerald-500/10 border-emerald-500/50"
                  : "bg-[#090d16] border-slate-800 hover:border-slate-700"
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[11px] font-medium text-slate-500 w-16 shrink-0">
                  {type === "transfer" ? "From" : "Account"}
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white truncate">
                  {selectedWallet && (
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: selectedWallet.color }}
                    />
                  )}
                  <span className="truncate">
                    {selectedWallet?.name ?? "Select"}
                  </span>
                </span>
              </div>
              <ChevronRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
            </button>

            {type === "transfer" && (
              <button
                type="button"
                onClick={() => {
                  setAutoAdvance(false);
                  setActivePicker((p) => (p === "toWallet" ? null : "toWallet"));
                }}
                className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left border transition cursor-pointer ${
                  activePicker === "toWallet"
                    ? "bg-emerald-500/10 border-emerald-500/50"
                    : "bg-[#090d16] border-slate-800 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[11px] font-medium text-slate-500 shrink-0">
                    To
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white truncate">
                    {selectedToWallet && (
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: selectedToWallet.color }}
                      />
                    )}
                    <span className="truncate">
                      {selectedToWallet?.name ?? "Select"}
                    </span>
                  </span>
                </div>
                <ChevronRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
              </button>
            )}
          </div>

          {/* 3. Category */}
          {type !== "transfer" && (
            <button
              type="button"
              onClick={() => {
                setAutoAdvance(false);
                setActivePicker((p) => (p === "category" ? null : "category"));
              }}
              className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left border transition cursor-pointer ${
                activePicker === "category"
                  ? "bg-emerald-500/10 border-emerald-500/50"
                  : "bg-[#090d16] border-slate-800 hover:border-slate-700"
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[11px] font-medium text-slate-500 w-16 shrink-0">
                  Category
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white truncate">
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{
                      backgroundColor: selectedCategory?.color ?? "#64748b",
                    }}
                  />
                  <span className="truncate">
                    {selectedCategory?.name ?? "Uncategorized"}
                  </span>
                </span>
              </div>
              <ChevronRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
            </button>
          )}

          {/* 4. Amount */}
          <button
            type="button"
            onClick={() => {
              setAutoAdvance(false);
              setActivePicker((p) => (p === "amount" ? null : "amount"));
            }}
            className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left border transition cursor-pointer ${
              activePicker === "amount"
                ? "bg-emerald-500/10 border-emerald-500/50"
                : "bg-[#090d16] border-slate-800 hover:border-slate-700"
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-medium text-slate-500 w-16 shrink-0">
                Amount
              </span>
              <span
                className={`text-sm font-bold font-mono tabular-nums ${
                  amount && Number(amount) > 0 ? "text-white" : "text-slate-500"
                }`}
              >
                {formattedAmount}
              </span>
            </div>
            <ChevronRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
          </button>

          {/* 5. Note */}
          <div className="flex items-center gap-2 rounded-xl bg-[#090d16] border border-slate-800 focus-within:border-emerald-500 px-3 py-1.5">
            <span className="text-[11px] font-medium text-slate-500 w-16 shrink-0">
              Note
            </span>
            <input
              type="text"
              value={note}
              onFocus={() => {
                setAutoAdvance(false);
                setActivePicker(null);
              }}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note..."
              className="w-full bg-transparent py-0.5 text-xs text-white placeholder:text-slate-600 focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-1.5 text-xs text-rose-300">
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
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold border transition cursor-pointer disabled:opacity-50 ${
                    confirmDelete
                      ? "bg-rose-500 hover:bg-rose-400 border-rose-500 text-white"
                      : "bg-rose-500/10 hover:bg-rose-500/20 border-rose-500/30 text-rose-300"
                  }`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {deleting ? "..." : confirmDelete ? "Confirm" : "Delete"}
                </button>
                <button
                  type="button"
                  disabled={saving || deleting}
                  onClick={handleDuplicate}
                  title="Duplicate with today's date"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold border border-slate-700 bg-[#090d16] hover:bg-slate-800 text-slate-200 transition cursor-pointer disabled:opacity-50"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Duplicate</span>
                </button>
              </>
            )}
            <button
              type="submit"
              disabled={saving || deleting}
              className="flex-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold py-2.5 text-xs sm:text-sm transition cursor-pointer"
            >
              {saving ? "Saving..." : editing ? "Save Changes" : "Add Transaction"}
            </button>
          </div>
        </form>
      </div>

      {/* Bottom Docked Picker Region */}
      <div className="flex-1 min-h-0 overflow-y-auto mt-3 pt-3 border-t border-slate-800/80">
        {activePicker === "date" ? (
          <DatePickerSheet
            value={date}
            onSelect={(d) => {
              setDate(d);
              setActivePicker(null);
            }}
            onClose={() => setActivePicker(null)}
          />
        ) : activePicker === "wallet" ? (
          <OptionPickerSheet
            title={type === "transfer" ? "From Account" : "Select Account"}
            selectedId={walletId}
            options={activeWallets.map((w) => ({
              id: w.id,
              label: w.name,
              color: w.color,
              sublabel: formatCurrency(w.balance, currency),
            }))}
            onSelect={handleSelectWallet}
            onClose={() => {
              setAutoAdvance(false);
              setActivePicker(null);
            }}
          />
        ) : activePicker === "toWallet" ? (
          <OptionPickerSheet
            title="To Account"
            selectedId={toWalletId}
            options={activeWallets
              .filter((w) => w.id !== walletId)
              .map((w) => ({
                id: w.id,
                label: w.name,
                color: w.color,
                sublabel: formatCurrency(w.balance, currency),
              }))}
            onSelect={handleSelectToWallet}
            onClose={() => {
              setAutoAdvance(false);
              setActivePicker(null);
            }}
          />
        ) : activePicker === "category" ? (
          <OptionPickerSheet
            title="Select Category"
            selectedId={categoryId}
            options={[
              ...filteredCategories.map((c) => ({
                id: c.id,
                label: c.name,
                color: c.color,
              })),
              { id: "", label: "Uncategorized", color: "#64748b" },
            ]}
            onSelect={handleSelectCategory}
            onClose={() => {
              setAutoAdvance(false);
              setActivePicker(null);
            }}
            allowCreateCategory={type === "income" ? "income" : "expense"}
            onCreateCategory={async (newName) => {
              const catType = type === "income" ? "income" : "expense";
              await addCategory(
                newName,
                catType,
                catType === "income" ? "#10b981" : "#f97316"
              );
            }}
          />
        ) : activePicker === "amount" ? (
          <AmountKeypadSheet
            value={amount}
            currency={currency}
            onChange={setAmount}
            onDone={handleAmountDone}
            onClose={() => {
              setAutoAdvance(false);
              setActivePicker(null);
            }}
          />
        ) : (
          <div className="h-full flex items-center justify-center text-center px-4">
            <p className="text-xs text-slate-500">
              Tap any field above to edit, or tap{" "}
              <span className="text-slate-300 font-medium">
                {editing ? "Save Changes" : "Add Transaction"}
              </span>
              .
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
