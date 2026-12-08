"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Archive,
  Banknote,
  CreditCard,
  Eye,
  EyeOff,
  Landmark,
  Smartphone,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useFinance } from "@/components/finance-provider";
import { formatCurrency } from "@/lib/currency";
import { AnimatedModal } from "@/components/animated-modal";
import type { Wallet, WalletType } from "@/lib/types";

const WALLET_TYPES: { id: WalletType; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "cash", label: "Cash", icon: Banknote },
  { id: "bank", label: "Bank Account", icon: Landmark },
  { id: "ewallet", label: "E-Wallet", icon: Smartphone },
  { id: "credit", label: "Credit Card", icon: CreditCard },
];

const COLORS = ["#10b981", "#3b82f6", "#06b6d4", "#a855f7", "#f97316", "#ec4899"];

export default function WalletsPage() {
  const { wallets, currency, addWallet, updateWallet, deleteWallet } = useFinance();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Wallet | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<WalletType>("bank");
  const [balance, setBalance] = useState("0");
  const [color, setColor] = useState(COLORS[0]);
  const [includeInNetWorth, setIncludeInNetWorth] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  const { netWorthBalance, totalAllBalance } = useMemo(() => {
    const active = wallets.filter((w) => !w.is_archived);
    return {
      netWorthBalance: active
        .filter((w) => w.include_in_net_worth !== false)
        .reduce((s, w) => s + w.balance, 0),
      totalAllBalance: active.reduce((s, w) => s + w.balance, 0),
    };
  }, [wallets]);

  function openNew() {
    setEditing(null);
    setName("");
    setType("bank");
    setBalance("0");
    setColor(COLORS[0]);
    setIncludeInNetWorth(true);
    setConfirmDelete(false);
    setError(null);
    setModalOpen(true);
  }

  function openEdit(w: Wallet) {
    setEditing(w);
    setName(w.name);
    setType(w.type);
    setBalance(String(w.balance));
    setColor(w.color);
    setIncludeInNetWorth(w.include_in_net_worth !== false);
    setConfirmDelete(false);
    setError(null);
    setModalOpen(true);
  }

  async function handleArchiveFromModal() {
    if (!editing) return;
    setError(null);
    setSaving(true);
    try {
      await updateWallet(editing.id, { is_archived: !editing.is_archived });
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update wallet");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteFromModal() {
    if (!editing) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setError(null);
    setDeleting(true);
    try {
      await deleteWallet(editing.id);
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete wallet");
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  }

  async function handleToggleNetWorth(w: Wallet) {
    setPageError(null);
    try {
      await updateWallet(w.id, {
        include_in_net_worth: w.include_in_net_worth === false,
      });
    } catch (err) {
      setPageError(
        err instanceof Error ? err.message : "Failed to update wallet visibility"
      );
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
        color,
        icon: type,
        include_in_net_worth: includeInNetWorth,
      };
      if (editing) {
        await updateWallet(editing.id, payload);
      } else {
        await addWallet(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save wallet");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell onFabClick={openNew} fabLabel="Add wallet">
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Wallets</h1>
            <p className="text-sm text-slate-400">
              Net Worth:{" "}
              <span className="text-white font-semibold font-mono tabular-nums">
                {formatCurrency(netWorthBalance, currency)}
              </span>
              {netWorthBalance !== totalAllBalance && (
                <span className="ml-2 text-xs text-slate-500">
                  (All wallets: {formatCurrency(totalAllBalance, currency)})
                </span>
              )}
            </p>
          </div>
          <Link
            href="/categories"
            aria-label="Manage categories"
            title="Manage Categories"
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 bg-[#0f1624] border border-slate-800/80 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition shrink-0"
          >
            <Tag className="h-4 w-4 text-emerald-400" />
            <span>Categories</span>
          </Link>
        </div>

        {pageError && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-xs text-rose-300">
            {pageError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {wallets.map((w) => {
            const typeMeta = WALLET_TYPES.find((t) => t.id === w.type) ?? WALLET_TYPES[0];
            const Icon = typeMeta.icon;
            const included = w.include_in_net_worth !== false;
            return (
              <div
                key={w.id}
                role="button"
                tabIndex={0}
                onClick={() => openEdit(w)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openEdit(w);
                  }
                }}
                className={`relative overflow-hidden rounded-2xl bg-[#0f1624] border border-slate-800/80 hover:border-slate-700/80 active:scale-[0.99] p-5 flex flex-col justify-between gap-4 transition cursor-pointer ${
                  w.is_archived ? "opacity-55" : ""
                }`}
              >
                <div
                  className="absolute inset-x-0 top-0 h-1 opacity-80"
                  style={{ backgroundColor: w.color }}
                />
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="h-10 w-10 rounded-xl flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: `${w.color}25`, color: w.color }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-white truncate">
                        {w.name}
                      </h3>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-xs text-slate-400">{typeMeta.label}</p>
                        {!included && (
                          <span className="rounded-full bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                            Excluded
                          </span>
                        )}
                        {w.is_archived && (
                          <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
                            Archived
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleNetWorth(w);
                    }}
                    title={
                      included
                        ? "Included in Net Worth (click to exclude)"
                        : "Excluded from Net Worth (click to include)"
                    }
                    className={`rounded-lg p-2 transition shrink-0 cursor-pointer ${
                      included
                        ? "text-emerald-400 hover:bg-slate-800"
                        : "text-slate-500 hover:text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    {included ? (
                      <Eye className="h-4 w-4" />
                    ) : (
                      <EyeOff className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <div className="pt-2 border-t border-slate-800/70 flex items-baseline justify-between">
                  <span className="text-xs text-slate-500">Current Balance</span>
                  <span
                    className={`text-lg font-bold font-mono ${
                      w.balance < 0 ? "text-rose-400" : "text-white"
                    }`}
                  >
                    {formatCurrency(w.balance, currency)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <AnimatedModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        panelClassName="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[#0f1624] border border-slate-800 p-6 shadow-2xl space-y-4"
      >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">
                {editing ? "Edit Wallet" : "New Wallet"}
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
                <label className="text-xs font-medium text-slate-400">Wallet Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. BCA Savings, GoPay"
                  className="mt-1 w-full rounded-xl bg-[#090d16] border border-slate-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-400">Type</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as WalletType)}
                    className="mt-1 w-full rounded-xl bg-[#090d16] border border-slate-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                  >
                    {WALLET_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-400">
                    {editing ? "Balance" : "Initial Balance"}
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={balance}
                    onChange={(e) => setBalance(e.target.value)}
                    className="mt-1 w-full rounded-xl bg-[#090d16] border border-slate-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-400">Accent Color</label>
                <div className="flex gap-2 mt-1.5">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className={`h-7 w-7 rounded-full border-2 transition ${
                        color === c ? "border-white scale-110" : "border-transparent"
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between rounded-xl bg-[#090d16] border border-slate-800 px-3.5 py-2.5 cursor-pointer">
                <div>
                  <span className="text-sm font-medium text-white block">
                    Include in Total Net Worth
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Turn off for receivables or money held by others
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={includeInNetWorth}
                  onChange={(e) => setIncludeInNetWorth(e.target.checked)}
                  className="h-4 w-4 accent-emerald-500 rounded"
                />
              </label>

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
                      onClick={handleDeleteFromModal}
                      title="Delete wallet"
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold border transition cursor-pointer disabled:opacity-50 ${
                        confirmDelete
                          ? "bg-rose-500 hover:bg-rose-400 border-rose-500 text-white"
                          : "bg-rose-500/10 hover:bg-rose-500/20 border-rose-500/30 text-rose-300"
                      }`}
                    >
                      <Trash2 className="h-4 w-4" />
                      {deleting ? "..." : confirmDelete ? "Confirm" : ""}
                    </button>
                    <button
                      type="button"
                      disabled={saving || deleting}
                      onClick={handleArchiveFromModal}
                      title={editing.is_archived ? "Unarchive wallet" : "Archive wallet"}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold border border-slate-700 bg-[#090d16] hover:bg-slate-800 text-amber-300 transition cursor-pointer disabled:opacity-50"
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
                  className="flex-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold py-2.5 text-sm transition cursor-pointer"
                >
                  {saving ? "Saving..." : editing ? "Save Changes" : "Create Wallet"}
                </button>
              </div>
            </form>
      </AnimatedModal>
    </AppShell>
  );
}
