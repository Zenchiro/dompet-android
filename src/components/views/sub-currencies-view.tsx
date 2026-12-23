"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { useFinance } from "@/components/finance-provider";
import { CURRENCIES, formatCurrency } from "@/lib/currency";
import { AnimatedModal } from "@/components/animated-modal";
import { AmountKeypadSheet } from "@/components/transaction-pickers";
import type { CurrencyCode } from "@/lib/types";

export interface SubCurrenciesViewProps {
  onBack?: () => void;
}

export function SubCurrenciesView({ onBack }: SubCurrenciesViewProps = {}) {
  const {
    settings,
    wallets,
    currency,
    updateSubCurrency,
    deleteSubCurrency,
  } = useFinance();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<CurrencyCode | null>(null);
  const [selectedCode, setSelectedCode] = useState<CurrencyCode>("USD");
  const [rateText, setRateText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const subCurrencies = useMemo(
    () => settings.sub_currencies ?? {},
    [settings.sub_currencies]
  );

  // Combine saved sub-currencies with any foreign currency auto-detected on wallets
  const items = useMemo(() => {
    const map = new Map<CurrencyCode, { code: CurrencyCode; rate: number | null; fromWallet: boolean }>();
    for (const [code, rate] of Object.entries(subCurrencies)) {
      if (code !== currency && typeof rate === "number" && rate > 0) {
        map.set(code as CurrencyCode, { code: code as CurrencyCode, rate, fromWallet: false });
      }
    }
    for (const w of wallets) {
      if (w.currency && w.currency !== currency) {
        const existing = map.get(w.currency);
        map.set(w.currency, {
          code: w.currency,
          rate: existing?.rate ?? null,
          fromWallet: true,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.code.localeCompare(b.code));
  }, [subCurrencies, wallets, currency]);

  const availableToAdd = useMemo(
    () =>
      Object.values(CURRENCIES).filter(
        (c) => c.code !== currency && !items.some((it) => it.code === c.code)
      ),
    [currency, items]
  );

  function openEdit(code: CurrencyCode, currentRate: number | null) {
    setEditingCode(code);
    setSelectedCode(code);
    setRateText(currentRate ? String(currentRate) : "");
    setError(null);
    setModalOpen(true);
  }

  function openNew() {
    if (availableToAdd.length === 0) return;
    setEditingCode(null);
    setSelectedCode(availableToAdd[0].code);
    setRateText("");
    setError(null);
    setModalOpen(true);
  }

  async function handleSaveRate() {
    const num = Number(rateText);
    if (!Number.isFinite(num) || num <= 0) {
      setError("Enter a positive exchange rate.");
      return;
    }
    await updateSubCurrency(editingCode ?? selectedCode, num);
    setModalOpen(false);
  }

  async function handleDelete() {
    if (!editingCode) return;
    await deleteSubCurrency(editingCode);
    setModalOpen(false);
  }

  const activeCode = editingCode ?? selectedCode;

  return (
    <>
      <div className="space-y-5 max-w-3xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                aria-label="Back to Settings"
                className="p-2 -ml-2 text-ink-2 hover:text-ink active:scale-95 transition cursor-pointer"
              >
                <ArrowLeft className="h-6 w-6" />
              </button>
            ) : (
              <Link
                href="/settings/"
                aria-label="Back to Settings"
                className="p-2 -ml-2 text-ink-2 hover:text-ink active:scale-95 transition"
              >
                <ArrowLeft className="h-6 w-6" />
              </Link>
            )}
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-ink">Sub Currency</h1>
              <p className="text-sm text-ink-2">
                Exchange rates relative to {currency}
              </p>
            </div>
          </div>

          {availableToAdd.length > 0 && (
            <button
              type="button"
              onClick={openNew}
              aria-label="Add sub currency"
              className="inline-flex items-center gap-1.5 rounded-2xl bg-accent hover:bg-accent-hover text-accent-fg font-bold px-3.5 py-2 text-xs transition cursor-pointer shrink-0"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Add</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {items.map((item) => {
            const meta = CURRENCIES[item.code];
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => openEdit(item.code, item.rate)}
                className="w-full text-left rounded-3xl bg-surface border border-line/60 hover:border-line-strong card-shadow active:scale-[0.99] p-5 space-y-2 transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-ink">
                    {item.code} — {meta.name}
                  </span>
                  {item.fromWallet && item.rate === null && (
                    <span className="rounded-full bg-warning-soft border border-warning/30 px-2 py-0.5 text-[10px] font-bold text-warning">
                      Set rate
                    </span>
                  )}
                </div>
                <p className="text-base font-extrabold font-mono tabular-nums text-accent-ink">
                  {item.code} 1 = {currency}{" "}
                  {item.rate !== null
                    ? formatCurrency(item.rate, currency).replace(/^[^\d-]+/, "")
                    : "—"}
                </p>
              </button>
            );
          })}

          {items.length === 0 && (
            <div className="sm:col-span-2 rounded-3xl bg-surface border border-line/60 card-shadow py-12 px-4 text-center text-sm text-ink-3">
              No foreign currencies yet. Tap + to add one, or create a wallet with a non-{currency} currency.
            </div>
          )}
        </div>
      </div>

      <AnimatedModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        panelClassName="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-surface border border-line p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5 shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto"
      >
        <div className="relative flex items-center justify-center">
          <h2 className="text-lg font-extrabold text-ink text-center">
            {editingCode ? `${editingCode} Exchange Rate` : "Add Sub Currency"}
          </h2>
          {editingCode && subCurrencies[editingCode] !== undefined && (
            <button
              type="button"
              onClick={handleDelete}
              title="Remove rate"
              className="absolute right-0 rounded-xl p-1.5 text-expense hover:bg-expense-soft cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>

        {!editingCode && (
          <div>
            <label className="text-xs font-semibold text-ink-2">Currency</label>
            <select
              value={selectedCode}
              onChange={(e) => setSelectedCode(e.target.value as CurrencyCode)}
              className="mt-1 w-full rounded-2xl bg-surface-2 border border-line px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
            >
              {availableToAdd.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.name} ({c.symbol})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="rounded-2xl bg-surface-2 border border-line px-4 py-3 text-center">
          <p className="text-xs text-ink-2 mb-1 font-semibold">1 {activeCode} equals</p>
          <p className="text-xl font-extrabold font-mono tabular-nums text-ink">
            {rateText && Number(rateText) > 0
              ? formatCurrency(Number(rateText), currency)
              : formatCurrency(0, currency)}
          </p>
        </div>

        {error && (
          <div className="rounded-2xl bg-expense-soft border border-expense/30 px-3 py-2 text-xs text-expense font-semibold">
            {error}
          </div>
        )}

        <div>
          <AmountKeypadSheet
            value={rateText}
            currency={currency}
            onChange={setRateText}
            onDone={handleSaveRate}
            onClose={() => setModalOpen(false)}
          />
        </div>
      </AnimatedModal>
    </>
  );
}
