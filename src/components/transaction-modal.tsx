"use client";

import React, { useMemo, useState } from "react";
import { Copy, Trash2, X } from "lucide-react";
import { useFinance } from "./finance-provider";
import { formatCurrency, getCurrencyMeta } from "@/lib/currency";
import { roundMoney } from "@/lib/finance-math";
import { suggestNotes } from "@/lib/note-suggestions";
import { resolveCategoryIconKey } from "@/lib/category-icons";
import { AnimatedModal } from "./animated-modal";
import { ParallaxScreen } from "./parallax-screen";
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
  const [isMobile, setIsMobile] = useState(true);

  React.useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const id = requestAnimationFrame(() => {
      setIsMobile(window.matchMedia("(max-width: 639px)").matches);
    });
    return () => cancelAnimationFrame(id);
  }, [open]);

  if (isMobile) {
    return (
      <ParallaxScreen
        open={open}
        onClose={onClose}
        className="!bg-surface flex flex-col px-5 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-[calc(0.75rem+env(safe-area-inset-bottom))] overflow-hidden"
      >
        <TransactionModalInner
          key={editing?.id ?? "new"}
          onClose={onClose}
          editing={editing}
        />
      </ParallaxScreen>
    );
  }

  return (
    <AnimatedModal
      open={open}
      onClose={onClose}
      swipeToDismiss={false}
      panelClassName="w-full sm:max-w-md h-[100dvh] sm:h-[680px] flex flex-col rounded-none sm:rounded-3xl bg-surface border-0 sm:border sm:border-line px-5 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:p-5 shadow-2xl overflow-hidden"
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
    settings,
    wallets,
    categories,
    transactions,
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
  const [nativeAmount, setNativeAmount] = useState(
    editing?.native_amount !== undefined ? String(editing.native_amount) : ""
  );
  const [note, setNote] = useState(editing?.note ?? "");
  const [noteFocused, setNoteFocused] = useState(false);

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

  const noteSuggestions = useMemo(
    () =>
      suggestNotes(transactions, {
        query: note,
        type,
        categoryId: type === "transfer" ? null : categoryId || null,
      }),
    [transactions, note, type, categoryId]
  );

  const selectedWallet = activeWallets.find((w) => w.id === walletId);
  const selectedToWallet = activeWallets.find((w) => w.id === toWalletId);
  const selectedCategory = filteredCategories.find((c) => c.id === categoryId);
  const foreignCurrency =
    selectedWallet?.currency && selectedWallet.currency !== currency
      ? selectedWallet.currency
      : type === "transfer" && selectedToWallet?.currency && selectedToWallet.currency !== currency
      ? selectedToWallet.currency
      : undefined;
  const activeRate = foreignCurrency ? settings.sub_currencies?.[foreignCurrency] ?? 1 : 1;
  const currencyMeta = getCurrencyMeta(foreignCurrency ?? currency);

  function handleForeignAmountChange(nextForeign: string) {
    setNativeAmount(nextForeign);
    const num = Number(nextForeign);
    if (nextForeign && Number.isFinite(num) && num > 0) {
      setAmount(String(roundMoney(num * activeRate, currency)));
    } else {
      setAmount("");
    }
  }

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
      const parsedNative = Number(nativeAmount);
      const hasNative =
        Boolean(foreignCurrency) && Number.isFinite(parsedNative) && parsedNative > 0;
      const payload = {
        type,
        amount: numAmount,
        wallet_id: walletId,
        to_wallet_id: type === "transfer" ? toWalletId : null,
        category_id: type === "transfer" ? null : categoryId || null,
        note: note.trim(),
        date,
        ...(hasNative
          ? { native_amount: parsedNative, native_currency: foreignCurrency }
          : {}),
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

  const activeUnderline =
    type === "expense"
      ? "border-expense"
      : type === "income"
      ? "border-income"
      : "border-transfer";

  const activeFocusUnderline =
    type === "expense"
      ? "focus-within:border-expense"
      : type === "income"
      ? "focus-within:border-income"
      : "focus-within:border-transfer";

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Top Pinned Form Section */}
      <div className="shrink-0">
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-ink">
            {editing ? "Edit Transaction" : "New Transaction"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1 text-ink-3 hover:bg-surface-2 hover:text-ink transition cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Type Switcher */}
        <div className="grid grid-cols-3 gap-1 rounded-2xl bg-surface-2 p-1 border border-line/70 mb-3">
          {(
            [
              {
                id: "expense",
                label: "Expense",
                active: "bg-expense-soft text-expense border border-expense/30",
              },
              {
                id: "income",
                label: "Income",
                active: "bg-income-soft text-income border border-income/30",
              },
              {
                id: "transfer",
                label: "Transfer",
                active: "bg-transfer-soft text-transfer border border-transfer/30",
              },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleTypeChange(t.id)}
              className={`rounded-xl py-1.5 text-xs font-bold transition cursor-pointer ${
                type === t.id ? t.active : "text-ink-2 hover:text-ink"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-1.5">
          {/* 1. Date */}
          <button
            type="button"
            onClick={() => {
              setAutoAdvance(false);
              setActivePicker((p) => (p === "date" ? null : "date"));
            }}
            className={`w-full flex items-center gap-2 border-b px-1 py-2.5 text-left transition cursor-pointer ${
              activePicker === "date"
                ? activeUnderline
                : "border-line hover:border-line-strong"
            }`}
          >
            <span className="text-[11px] font-semibold text-ink-3 w-16 shrink-0">
              Date
            </span>
            <span className="text-xs font-semibold text-ink truncate">
              {formatDisplayDate(date)}
            </span>
          </button>

          {/* 2. Account (& To Account for Transfer) */}
          <div className={type === "transfer" ? "grid grid-cols-2 gap-3" : ""}>
            <button
              type="button"
              onClick={() => {
                setAutoAdvance(false);
                setActivePicker((p) => (p === "wallet" ? null : "wallet"));
              }}
              className={`w-full flex items-center gap-2 border-b px-1 py-2.5 text-left transition cursor-pointer ${
                activePicker === "wallet"
                  ? activeUnderline
                  : "border-line hover:border-line-strong"
              }`}
            >
              <span className="text-[11px] font-semibold text-ink-3 w-16 shrink-0">
                {type === "transfer" ? "From" : "Account"}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink truncate min-w-0">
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
            </button>

            {type === "transfer" && (
              <button
                type="button"
                onClick={() => {
                  setAutoAdvance(false);
                  setActivePicker((p) => (p === "toWallet" ? null : "toWallet"));
                }}
                className={`w-full flex items-center gap-2 border-b px-1 py-2.5 text-left transition cursor-pointer ${
                  activePicker === "toWallet"
                    ? activeUnderline
                    : "border-line hover:border-line-strong"
                }`}
              >
                <span className="text-[11px] font-semibold text-ink-3 shrink-0">
                  To
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink truncate min-w-0">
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
              className={`w-full flex items-center gap-2 border-b px-1 py-2.5 text-left transition cursor-pointer ${
                activePicker === "category"
                  ? activeUnderline
                  : "border-line hover:border-line-strong"
              }`}
            >
              <span className="text-[11px] font-semibold text-ink-3 w-16 shrink-0">
                Category
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink truncate min-w-0">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{
                    backgroundColor: selectedCategory?.color ?? "#8a928d",
                  }}
                />
                <span className="truncate">
                  {selectedCategory?.name ?? "Uncategorized"}
                </span>
              </span>
            </button>
          )}

          {/* 4. Amount */}
          <button
            type="button"
            onClick={() => {
              setAutoAdvance(false);
              setActivePicker((p) => (p === "amount" ? null : "amount"));
            }}
            className={`w-full flex items-center gap-2 border-b px-1 py-2.5 text-left transition cursor-pointer ${
              activePicker === "amount"
                ? activeUnderline
                : "border-line hover:border-line-strong"
            }`}
          >
            <span className="text-[11px] font-semibold text-ink-3 w-16 shrink-0">
              Amount
            </span>
            <span
              className={`text-sm font-extrabold font-mono tabular-nums ${
                (foreignCurrency ? nativeAmount && Number(nativeAmount) > 0 : amount && Number(amount) > 0)
                  ? "text-ink"
                  : "text-ink-3"
              }`}
            >
              {foreignCurrency
                ? nativeAmount && Number(nativeAmount) > 0
                  ? formatCurrency(Number(nativeAmount), foreignCurrency)
                  : `${currencyMeta.symbol} 0`
                : formattedAmount}
            </span>
          </button>

          {/* 4b. Primary Currency Equivalent (when wallet uses a foreign Sub Currency) */}
          {foreignCurrency && (
            <div
              className={`flex items-center gap-2 border-b border-line px-1 py-2 transition ${activeFocusUnderline}`}
            >
              <span className="text-[11px] font-semibold text-ink-3 w-16 shrink-0">
                {currency}
              </span>
              <input
                type="number"
                step="any"
                min="0"
                value={amount}
                onFocus={() => {
                  setAutoAdvance(false);
                  setActivePicker(null);
                }}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={`Value in ${currency}...`}
                className="w-full bg-transparent text-xs font-mono text-ink placeholder:text-ink-3 focus:outline-none"
              />
            </div>
          )}

          {/* 5. Note */}
          <div className="space-y-1.5">
            <div
              className={`flex items-center gap-2 border-b border-line px-1 py-2 transition ${activeFocusUnderline}`}
            >
              <span className="text-[11px] font-semibold text-ink-3 w-16 shrink-0">
                Note
              </span>
              <input
                type="text"
                value={note}
                onFocus={() => {
                  setAutoAdvance(false);
                  setActivePicker(null);
                  setNoteFocused(true);
                }}
                onBlur={() => setNoteFocused(false)}
                onChange={(e) => {
                  setNote(e.target.value);
                  setNoteFocused(true);
                }}
                placeholder="Optional note..."
                className="w-full bg-transparent text-xs text-ink placeholder:text-ink-3 focus:outline-none"
              />
            </div>

            {noteFocused && noteSuggestions.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                {noteSuggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setNote(suggestion);
                      setNoteFocused(false);
                    }}
                    className="shrink-0 rounded-full bg-surface-2 hover:opacity-90 active:scale-95 border border-line px-2.5 py-1 text-[11px] font-semibold text-ink transition cursor-pointer"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-2xl bg-expense-soft border border-expense/30 px-3 py-1.5 text-xs text-expense font-semibold">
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
                  className={`inline-flex items-center justify-center gap-1.5 rounded-2xl px-3 py-2.5 text-xs font-bold border transition cursor-pointer disabled:opacity-50 ${
                    confirmDelete
                      ? "bg-expense border-expense text-white"
                      : "bg-expense-soft border-expense/30 text-expense"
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
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl px-3 py-2.5 text-xs font-bold border border-line bg-surface-2 hover:opacity-90 text-ink transition cursor-pointer disabled:opacity-50"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Duplicate</span>
                </button>
              </>
            )}
            <button
              type="submit"
              disabled={saving || deleting}
              className="flex-1 rounded-2xl bg-accent hover:bg-accent-hover disabled:opacity-50 text-accent-fg font-bold py-2.5 text-xs sm:text-sm transition cursor-pointer"
            >
              {saving ? "Saving..." : editing ? "Save Changes" : "Add Transaction"}
            </button>
          </div>
        </form>
      </div>

      {/* Bottom Docked Picker Region */}
      <div className="flex-1 min-h-0 overflow-y-auto mt-3 pt-3 border-t border-line">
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
                icon: resolveCategoryIconKey(c),
              })),
              { id: "", label: "Uncategorized", color: "#94a3b8", icon: "tag" },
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
            value={foreignCurrency ? nativeAmount : amount}
            currency={foreignCurrency ?? currency}
            onChange={foreignCurrency ? handleForeignAmountChange : setAmount}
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
