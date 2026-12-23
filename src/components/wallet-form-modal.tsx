"use client";

import React, { useState } from "react";
import {
  Archive,
  Banknote,
  CreditCard,
  Landmark,
  Smartphone,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { useFinance } from "@/components/finance-provider";
import { AnimatedModal } from "@/components/animated-modal";
import { CURRENCIES, getCurrencyMeta } from "@/lib/currency";
import type { CurrencyCode, Wallet, WalletType } from "@/lib/types";

export const WALLET_TYPES: {
  id: WalletType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "cash", label: "Cash", icon: Banknote },
  { id: "bank", label: "Bank Account", icon: Landmark },
  { id: "ewallet", label: "E-Wallet", icon: Smartphone },
  { id: "credit", label: "Credit Card", icon: CreditCard },
  { id: "investment", label: "Investment", icon: TrendingUp },
];

export const WALLET_COLORS = [
  "#10b981",
  "#3b82f6",
  "#06b6d4",
  "#a855f7",
  "#f97316",
  "#ec4899",
];

interface WalletFormBodyProps {
  editing: Wallet | null;
  onClose: () => void;
}

function WalletFormBody({ editing, onClose }: WalletFormBodyProps) {
  const { currency, addWallet, updateWallet, deleteWallet } = useFinance();

  const isForeign = Boolean(editing?.currency && editing.currency !== currency);
  const [name, setName] = useState(editing?.name ?? "");
  const [type, setType] = useState<WalletType>(editing?.type ?? "bank");
  const [balance, setBalance] = useState(
    editing
      ? String(
          isForeign
            ? editing.native_balance ?? editing.native_opening_balance ?? 0
            : editing.balance
        )
      : "0"
  );
  const [walletCurrency, setWalletCurrency] = useState<CurrencyCode>(
    editing?.currency ?? currency
  );
  const [color, setColor] = useState(editing?.color ?? WALLET_COLORS[0]);
  const [includeInNetWorth, setIncludeInNetWorth] = useState(
    editing ? editing.include_in_net_worth !== false : true
  );
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleArchive() {
    if (!editing) return;
    setError(null);
    setSaving(true);
    try {
      await updateWallet(editing.id, { is_archived: !editing.is_archived });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update wallet");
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
      await deleteWallet(editing.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete wallet");
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setError(null);
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        type,
        balance: Number(balance) || 0,
        currency: walletCurrency,
        color,
        icon: type,
        include_in_net_worth: includeInNetWorth,
      };
      if (editing) {
        await updateWallet(editing.id, payload);
      } else {
        await addWallet(payload);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save wallet");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <h2 className="text-lg font-extrabold text-ink text-center">
        {editing ? "Edit Wallet" : "New Wallet"}
      </h2>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="text-xs font-semibold text-ink-2">Wallet Name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. BCA Savings, GoPay"
            className="mt-1 w-full rounded-2xl bg-surface-2 border border-line px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-accent"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-ink-2">Type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as WalletType)}
              className="mt-1 w-full rounded-2xl bg-surface-2 border border-line px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
            >
              {WALLET_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-ink-2">
              {editing ? "Balance" : "Initial Balance"}
            </label>
            <div className="mt-1 flex items-center rounded-2xl bg-surface-2 border border-line focus-within:border-accent px-3 py-2.5 gap-1.5">
              <span className="text-xs font-mono text-ink-2 shrink-0">
                {getCurrencyMeta(walletCurrency).symbol}
              </span>
              <input
                type="number"
                step="any"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                className="w-full bg-transparent text-sm text-ink focus:outline-none font-mono"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-ink-2">Wallet Currency</label>
          <select
            value={walletCurrency}
            onChange={(e) => setWalletCurrency(e.target.value as CurrencyCode)}
            className="mt-1 w-full rounded-2xl bg-surface-2 border border-line px-3 py-2 text-sm text-ink focus:outline-none focus:border-accent"
          >
            {Object.values(CURRENCIES).map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} — {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-semibold text-ink-2">Accent Color</label>
          <div className="flex gap-2 mt-1.5">
            {WALLET_COLORS.map((c) => (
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

        <label className="flex items-center justify-between rounded-2xl bg-surface-2 border border-line px-3.5 py-2.5 cursor-pointer">
          <div>
            <span className="text-sm font-bold text-ink block">
              Include in Total Net Worth
            </span>
            <span className="text-[11px] text-ink-3">
              Turn off for receivables or money held by others
            </span>
          </div>
          <input
            type="checkbox"
            checked={includeInNetWorth}
            onChange={(e) => setIncludeInNetWorth(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent)] rounded"
          />
        </label>

        {error && (
          <div className="rounded-2xl bg-expense-soft border border-expense/30 px-3 py-2 text-xs text-expense font-semibold">
            {error}
          </div>
        )}

        {confirmDelete && (
          <p className="text-[11px] text-warning leading-relaxed font-medium">
            Transfers to/from other wallets will be preserved on those wallets so their balances stay unchanged.
          </p>
        )}

        <div className="flex items-center gap-2 pt-1">
          {editing && (
            <>
              <button
                type="button"
                disabled={saving || deleting}
                onClick={handleDelete}
                title="Delete wallet"
                className={`inline-flex items-center justify-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-sm font-bold border transition cursor-pointer disabled:opacity-50 ${
                  confirmDelete
                    ? "bg-expense border-expense text-white"
                    : "bg-expense-soft border-expense/30 text-expense"
                }`}
              >
                <Trash2 className="h-4 w-4" />
                {deleting ? "..." : confirmDelete ? "Confirm" : ""}
              </button>
              <button
                type="button"
                disabled={saving || deleting}
                onClick={handleArchive}
                title={editing.is_archived ? "Unarchive wallet" : "Archive wallet"}
                className="inline-flex items-center justify-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-sm font-bold border border-line bg-surface-2 hover:opacity-90 text-warning transition cursor-pointer disabled:opacity-50"
              >
                <Archive className="h-4 w-4" />
                <span className="hidden sm:inline">
                  {editing.is_archived ? "Unarchive" : "Archive"}
                </span>
              </button>
            </>
          )}
          <button
            type="submit"
            disabled={saving || deleting}
            className="flex-1 rounded-2xl bg-accent hover:bg-accent-hover disabled:opacity-50 text-accent-fg font-bold py-2.5 text-sm transition cursor-pointer"
          >
            {saving ? "Saving..." : editing ? "Save Changes" : "Create Wallet"}
          </button>
        </div>
      </form>
    </>
  );
}

export interface WalletFormModalProps {
  open: boolean;
  formKey: number;
  editing: Wallet | null;
  onClose: () => void;
}

export function WalletFormModal({
  open,
  formKey,
  editing,
  onClose,
}: WalletFormModalProps) {
  return (
    <AnimatedModal
      open={open}
      onClose={onClose}
      panelClassName="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-surface border border-line p-6 shadow-2xl space-y-4"
    >
      <WalletFormBody key={formKey} editing={editing} onClose={onClose} />
    </AnimatedModal>
  );
}
