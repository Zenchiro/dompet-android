"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Cloud,
  Download,
  FileJson,
  FileSpreadsheet,
  History,
  LogOut,
  RotateCcw,
  Tag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import {
  LAST_RESET_BACKUP_KEY,
  useFinance,
} from "@/components/finance-provider";
import { APP_VERSION, CHANGELOG } from "@/lib/changelog";
import { CURRENCIES, formatCurrency } from "@/lib/currency";
import {
  downloadTextFile,
  exportStateToJson,
  exportTransactionsToCsv,
} from "@/lib/csv";
import { useModalBackHandler } from "@/lib/use-modal-back";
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
    importJson,
    resetDemoData,
    resetAllData,
    signOut,
  } = useFinance();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState("");
  const [resetting, setResetting] = useState(false);
  const [changelogOpen, setChangelogOpen] = useState(false);

  useModalBackHandler(resetModalOpen, () => setResetModalOpen(false));
  const [lastAutoBackup, setLastAutoBackup] = useState<{
    savedAt: string;
    json: string;
  } | null>(null);

  React.useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        const raw = localStorage.getItem(LAST_RESET_BACKUP_KEY);
        if (raw) {
          setLastAutoBackup(JSON.parse(raw));
        }
      } catch {
        // Ignore corrupt backup
      }
    });
    return () => cancelAnimationFrame(id);
  }, []);

  async function handleConfirmReset(e: React.FormEvent) {
    e.preventDefault();
    if (resetConfirmText.trim().toUpperCase() !== "RESET") return;
    setStatusMsg(null);
    setErrorMsg(null);
    setResetting(true);
    try {
      await resetAllData();
      try {
        const raw = localStorage.getItem(LAST_RESET_BACKUP_KEY);
        if (raw) setLastAutoBackup(JSON.parse(raw));
      } catch {
        // Ignore
      }
      setResetModalOpen(false);
      setResetConfirmText("");
      setStatusMsg(
        "All wallets, transactions, and budgets have been reset. A local backup was saved automatically."
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to reset data.");
    } finally {
      setResetting(false);
    }
  }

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

  async function handleImportJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg(null);
    setErrorMsg(null);
    setImporting(true);
    try {
      const text = await file.text();
      const res = await importJson(text);
      setStatusMsg(
        `Restored ${res.transactions} transactions, ${res.wallets} wallets, and ${res.budgets} budgets from JSON backup.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to import JSON backup.");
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

        {/* Categories Link */}
        <Link
          href="/categories"
          className="rounded-2xl bg-[#0f1624] hover:bg-slate-800/40 border border-slate-800/80 p-5 flex items-center justify-between gap-3 transition"
        >
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
              <Tag className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Categories</h2>
              <p className="text-xs text-slate-400">
                Manage {categories.filter((c) => c.type === "expense").length} expense &{" "}
                {categories.filter((c) => c.type === "income").length} income categories
              </p>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 text-slate-500" />
        </Link>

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

            <button
              type="button"
              disabled={importing}
              onClick={() => jsonInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-50 border border-sky-500/30 px-4 py-2.5 text-sm font-medium text-sky-300 transition cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              {importing ? "Restoring..." : "Import JSON Backup"}
            </button>
            <input
              ref={jsonInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportJson}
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

        {/* Danger Zone / Reset Data */}
        <section className="rounded-2xl bg-[#0f1624] border border-rose-500/25 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-rose-400" />
            <h2 className="text-base font-semibold text-white">Reset Data</h2>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Wipe all wallets, transactions, and budgets to start fresh or test a new import.
            Before deleting, Dompet automatically downloads a JSON backup and stores a
            recovery snapshot locally.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setResetConfirmText("");
                setResetModalOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 px-4 py-2.5 text-sm font-medium text-rose-300 transition cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              Reset All Data
            </button>

            {lastAutoBackup && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const stamp = lastAutoBackup.savedAt
                      .slice(0, 19)
                      .replace(/[T:]/g, "-");
                    downloadTextFile(
                      `dompet-pre-reset-backup-${stamp}.json`,
                      lastAutoBackup.json,
                      "application/json"
                    );
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#090d16] hover:bg-slate-800 border border-slate-700 px-4 py-2.5 text-xs font-medium text-slate-300 transition cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-emerald-400" />
                  Download Last Auto-Backup (
                  {new Date(lastAutoBackup.savedAt).toLocaleString()})
                </button>
                <button
                  type="button"
                  disabled={importing}
                  onClick={async () => {
                    setStatusMsg(null);
                    setErrorMsg(null);
                    setImporting(true);
                    try {
                      const res = await importJson(lastAutoBackup.json);
                      setStatusMsg(
                        `Restored ${res.transactions} transactions and ${res.budgets} budgets from last auto-backup.`
                      );
                    } catch (err) {
                      setErrorMsg(
                        err instanceof Error ? err.message : "Failed to restore backup."
                      );
                    } finally {
                      setImporting(false);
                    }
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-50 border border-emerald-500/30 px-4 py-2.5 text-xs font-medium text-emerald-300 transition cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {importing ? "Restoring..." : "Restore Last Auto-Backup"}
                </button>
              </>
            )}
          </div>
        </section>

        {/* Version & Changelog */}
        <section className="rounded-2xl bg-[#0f1624] border border-slate-800/80 p-5 space-y-4">
          <button
            type="button"
            onClick={() => setChangelogOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-slate-800 flex items-center justify-center text-slate-300">
                <History className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-white">About Dompet</h2>
                  <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 font-mono">
                    v{APP_VERSION}
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  View release notes &amp; changelog
                </p>
              </div>
            </div>
            <ChevronDown
              className={`h-4 w-4 text-slate-400 transition-transform ${
                changelogOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {changelogOpen && (
            <div className="pt-3 border-t border-slate-800/80 space-y-4 max-h-96 overflow-y-auto pr-1 animate-panel">
              {CHANGELOG.map((entry) => (
                <div key={entry.version} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">
                      v{entry.version} — {entry.title}
                    </span>
                    <span className="text-[11px] text-slate-500 font-mono">
                      {entry.date}
                    </span>
                  </div>
                  <ul className="list-disc list-inside space-y-1 text-xs text-slate-400">
                    {entry.changes.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {resetModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 animate-backdrop">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[#0f1624] border border-rose-500/30 p-6 shadow-2xl space-y-4 animate-sheet">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-rose-400">
                <AlertTriangle className="h-5 w-5" />
                <h2 className="text-lg font-semibold text-white">Confirm Data Reset</h2>
              </div>
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              This will automatically save a local JSON backup first, then delete all your{" "}
              <strong>wallets, transactions, and budgets</strong>. Your profile and categories
              will remain intact.
            </p>

            <form onSubmit={handleConfirmReset} className="space-y-4">
              <div>
                <label className="text-xs font-medium text-slate-400">
                  Type <code className="text-rose-300 font-bold">RESET</code> to confirm
                </label>
                <input
                  type="text"
                  required
                  value={resetConfirmText}
                  onChange={(e) => setResetConfirmText(e.target.value)}
                  placeholder="RESET"
                  className="mt-1.5 w-full rounded-xl bg-[#090d16] border border-slate-800 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setResetModalOpen(false)}
                  className="flex-1 rounded-xl bg-slate-800 hover:bg-slate-700 py-2.5 text-sm font-medium text-slate-200 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    resetting || resetConfirmText.trim().toUpperCase() !== "RESET"
                  }
                  className="flex-1 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-40 py-2.5 text-sm font-semibold text-white transition cursor-pointer"
                >
                  {resetting ? "Backing up & resetting..." : "Backup & Reset"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
