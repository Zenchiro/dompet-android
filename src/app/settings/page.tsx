"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  Cloud,
  Download,
  FileJson,
  FileSpreadsheet,
  LogOut,
  RotateCcw,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useFinance } from "@/components/finance-provider";
import { CURRENCIES, formatCurrency } from "@/lib/currency";
import {
  downloadTextFile,
  exportStateToJson,
  exportTransactionsToCsv,
} from "@/lib/csv";
import type { CurrencyCode } from "@/lib/types";

export default function SettingsPage() {
  const {
    profile,
    wallets,
    categories,
    transactions,
    budgets,
    currency,
    isDemo,
    lastSyncedAt,
    updateCurrency,
    importCsv,
    resetDemoData,
    signOut,
  } = useFinance();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleCurrencyChange(next: CurrencyCode) {
    setStatusMsg(null);
    await updateCurrency(next);
    setStatusMsg(`Primary currency updated to ${next}.`);
  }

  function handleExportCsv() {
    const csv = exportTransactionsToCsv(transactions, wallets, categories);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(`dompet-transactions-${stamp}.csv`, csv, "text/csv;charset=utf-8");
  }

  function handleExportJson() {
    const json = exportStateToJson({
      profile,
      wallets,
      categories,
      transactions,
      budgets,
    });
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(`dompet-backup-${stamp}.json`, json, "application/json");
  }

  async function handleImportCsv(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg(null);
    setErrorMsg(null);
    setImporting(true);
    try {
      const text = await file.text();
      const count = await importCsv(text);
      setStatusMsg(`Imported ${count} transaction${count === 1 ? "" : "s"} from CSV.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to import CSV.");
    } finally {
      setImporting(false);
      e.target.value = "";
    }
  }

  return (
    <AppShell>
      <div className="space-y-6 max-w-3xl">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Settings & Data</h1>
          <p className="text-sm text-slate-400">
            Configure currency, multi-device cloud sync, and CSV/JSON backups
          </p>
        </div>

        {statusMsg && (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-sm text-emerald-300">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-300">
            {errorMsg}
          </div>
        )}

        {/* Currency */}
        <section className="rounded-2xl bg-[#0f1624] border border-slate-800/80 p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-white">Primary Currency</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Synced across your mobile and desktop devices. Preview:{" "}
              <span className="text-white font-mono">
                {formatCurrency(1250000, currency)}
              </span>
            </p>
          </div>
          <select
            value={currency}
            onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
            className="w-full sm:w-72 rounded-xl bg-[#090d16] border border-slate-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
          >
            {Object.values(CURRENCIES).map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} — {c.name} ({c.symbol})
              </option>
            ))}
          </select>
        </section>

        {/* Import / Export */}
        <section className="rounded-2xl bg-[#0f1624] border border-slate-800/80 p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-white">Import & Export</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Export your ledger to CSV/JSON or bulk-import transactions from a CSV file.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 rounded-xl bg-[#090d16] hover:bg-slate-800 border border-slate-700 px-4 py-2.5 text-sm font-medium text-white transition cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
              Export CSV
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-2 rounded-xl bg-[#090d16] hover:bg-slate-800 border border-slate-700 px-4 py-2.5 text-sm font-medium text-white transition cursor-pointer"
            >
              <FileJson className="h-4 w-4 text-sky-400" />
              Export JSON Backup
            </button>

            <button
              type="button"
              disabled={importing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-50 border border-emerald-500/30 px-4 py-2.5 text-sm font-medium text-emerald-300 transition cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              {importing ? "Importing..." : "Import CSV"}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleImportCsv}
              className="hidden"
            />
          </div>

          <p className="text-[11px] text-slate-500">
            CSV columns supported: <code>date, type, amount, wallet, to_wallet, category, note</code>
          </p>
        </section>

        {/* Sync & Account */}
        <section className="rounded-2xl bg-[#0f1624] border border-slate-800/80 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Cloud className="h-5 w-5 text-emerald-400" />
            <h2 className="text-base font-semibold text-white">Multi-Device Sync</h2>
          </div>

          {isDemo ? (
            <div className="space-y-3">
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 p-4 text-xs text-amber-200 leading-relaxed">
                Currently running in <strong>Local Demo Mode</strong> (data is saved in this
                browser&apos;s localStorage). To sync automatically between your mobile and
                desktop, create a free Supabase project, run{" "}
                <code className="text-white">supabase/schema.sql</code>, and set{" "}
                <code className="text-white">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                <code className="text-white">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in{" "}
                <code className="text-white">.env.local</code>.
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    resetDemoData();
                    setStatusMsg("Demo data reset to defaults.");
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#090d16] hover:bg-slate-800 border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 transition cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Demo Data
                </button>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-800 hover:bg-slate-700 px-4 py-2 text-xs font-medium text-white transition"
                >
                  <Download className="h-3.5 w-3.5" />
                  Go to Sign In
                </Link>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm text-slate-200">
                  Signed in as <span className="font-semibold">{profile?.email}</span>
                </p>
                <p className="text-xs text-slate-500">
                  Last synced:{" "}
                  {lastSyncedAt ? new Date(lastSyncedAt).toLocaleTimeString() : "Active"}
                </p>
              </div>
              <button
                type="button"
                onClick={signOut}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 px-4 py-2 text-sm font-medium text-rose-300 transition cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
