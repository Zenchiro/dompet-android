"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Download,
  FileJson,
  FileSpreadsheet,
  History,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import { useFinance, useUiPreferences } from "@/components/finance-provider";
import { APP_VERSION, CHANGELOG } from "@/lib/changelog";
import { CURRENCIES, formatCurrency } from "@/lib/currency";
import { exportTransactionsToCsv } from "@/lib/csv";
import { buildBackup } from "@/lib/backup";
import {
  formatCycleRange,
  getCurrentCycleMonth,
  getCycleRange,
  LAST_DAY_OF_MONTH,
} from "@/lib/billing-cycle";
import { THEME_ACCENTS, THEME_MODES } from "@/lib/theme";
import { fileStamp, saveAndShare } from "@/lib/native-files";
import { AnimatedModal } from "@/components/animated-modal";
import type { CurrencyCode } from "@/lib/types";

export interface SettingsViewProps {
  onBack?: () => void;
  onOpenSubCurrencies?: () => void;
}

export function SettingsView({
  onBack,
  onOpenSubCurrencies,
}: SettingsViewProps = {}) {
  const {
    settings,
    walletRecords,
    categories,
    transactions,
    budgets,
    currency,
    monthStartDay,
    lastResetBackup,
    updateCurrency,
    updateMonthStartDay,
    importCsv,
    importJson,
    resetAllData,
  } = useFinance();
  const {
    hideNetWorth,
    themeMode,
    themeAccent,
    updateThemeMode,
    updateThemeAccent,
  } = useUiPreferences();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState("");
  const [resetting, setResetting] = useState(false);
  const [pendingRestoreJson, setPendingRestoreJson] = useState<string | null>(null);
  const [changelogOpen, setChangelogOpen] = useState(false);

  async function handleConfirmReset(e: React.FormEvent) {
    e.preventDefault();
    if (resetConfirmText.trim().toUpperCase() !== "RESET") return;
    setStatusMsg(null);
    setErrorMsg(null);
    setResetting(true);
    try {
      await resetAllData();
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

  async function handleExportCsv() {
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const csv = exportTransactionsToCsv(transactions, walletRecords, categories);
      const stamp = new Date().toISOString().slice(0, 10);
      const savedTo = await saveAndShare(
        `dompet-transactions-${stamp}.csv`,
        csv,
        "text/csv;charset=utf-8"
      );
      setStatusMsg(`CSV exported to ${savedTo}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to export CSV.");
    }
  }

  async function handleExportJson() {
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const json = buildBackup({
        settings: {
          ...settings,
          ...(hideNetWorth ? { hide_net_worth: true } : {}),
          theme_mode: themeMode,
          theme_accent: themeAccent,
        },
        wallets: walletRecords,
        categories,
        transactions,
        budgets,
      });
      const stamp = new Date().toISOString().slice(0, 10);
      const savedTo = await saveAndShare(
        `dompet-backup-${stamp}.json`,
        json,
        "application/json"
      );
      setStatusMsg(`JSON backup saved to ${savedTo}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to export JSON backup.");
    }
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
    try {
      const text = await file.text();
      setPendingRestoreJson(text);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to read backup file.");
    } finally {
      e.target.value = "";
    }
  }

  async function handleConfirmRestore() {
    if (!pendingRestoreJson) return;
    setStatusMsg(null);
    setErrorMsg(null);
    setImporting(true);
    try {
      const res = await importJson(pendingRestoreJson);
      setPendingRestoreJson(null);
      setStatusMsg(
        `Restored ${res.transactions} transactions, ${res.wallets} wallets, and ${res.budgets} budgets from JSON backup.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to import JSON backup.");
      setPendingRestoreJson(null);
    } finally {
      setImporting(false);
    }
  }

  return (
    <>
      <div className="space-y-5 max-w-3xl">
        <div className="flex items-center gap-3">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to Dashboard"
              className="p-2 -ml-2 text-ink-2 hover:text-ink active:scale-95 transition cursor-pointer"
            >
              <ArrowLeft className="h-6 w-6" />
            </button>
          ) : (
            <Link
              href="/"
              aria-label="Back to Dashboard"
              className="md:hidden p-2 -ml-2 text-ink-2 hover:text-ink active:scale-95 transition"
            >
              <ArrowLeft className="h-6 w-6" />
            </Link>
          )}
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">Settings &amp; Data</h1>
            <p className="text-sm text-ink-2">
              Theme, currency, payday cycle, and local backups
            </p>
          </div>
        </div>

        {statusMsg && (
          <div className="rounded-2xl bg-income-soft border border-income/30 px-4 py-3 text-sm font-semibold text-income">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-2xl bg-expense-soft border border-expense/30 px-4 py-3 text-sm font-semibold text-expense">
            {errorMsg}
          </div>
        )}

        {/* Appearance (Modular Base Mode × Pastel Accent) */}
        <section className="rounded-3xl bg-surface border border-line/60 card-shadow p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-ink">Appearance</h2>
            <p className="text-xs text-ink-2 mt-0.5">
              Mix any base mode with your favorite pastel accent
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <p className="text-xs font-semibold text-ink-2 mb-2">Mode</p>
              <div className="grid grid-cols-3 gap-2 rounded-2xl bg-surface-2 p-1 border border-line/70">
                {THEME_MODES.map((m) => {
                  const active = themeMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => updateThemeMode(m.id)}
                      className={`rounded-xl py-2 text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                        active
                          ? "bg-surface text-ink border border-accent-border shadow-sm"
                          : "text-ink-2 hover:text-ink border border-transparent"
                      }`}
                    >
                      <span
                        className="h-3 w-3 rounded-full border border-line-strong shrink-0"
                        style={{ backgroundColor: m.previewBg }}
                      />
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-ink-2 mb-2">Pastel Accent</p>
              <div className="grid grid-cols-5 gap-2">
                {THEME_ACCENTS.map((a) => {
                  const active = themeAccent === a.id;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => updateThemeAccent(a.id)}
                      className={`flex flex-col items-center gap-1.5 rounded-2xl py-2.5 px-1 border transition active:scale-95 cursor-pointer ${
                        active
                          ? "bg-accent-soft border-accent-border text-accent-ink"
                          : "bg-surface-2 border-line/60 text-ink-2 hover:text-ink"
                      }`}
                    >
                      <span
                        className={`h-6 w-6 rounded-full border-2 transition ${
                          active ? "border-ink scale-110" : "border-transparent"
                        }`}
                        style={{ backgroundColor: a.swatch }}
                      />
                      <span className="text-[11px] font-bold">{a.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Currency */}
        <section className="rounded-3xl bg-surface border border-line/60 card-shadow p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-ink">Primary Currency</h2>
            <p className="text-xs text-ink-2 mt-0.5">
              Stored locally on this device. Preview:{" "}
              <span className="text-ink font-bold font-mono tabular-nums">
                {formatCurrency(1250000, currency)}
              </span>
            </p>
          </div>
          <select
            value={currency}
            onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
            className="w-full sm:w-72 rounded-2xl bg-surface-2 border border-line px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
          >
            {Object.values(CURRENCIES).map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} — {c.name} ({c.symbol})
              </option>
            ))}
          </select>

          {onOpenSubCurrencies ? (
            <button
              type="button"
              onClick={onOpenSubCurrencies}
              className="w-full flex items-center justify-between gap-3 rounded-2xl bg-surface-2 hover:opacity-90 border border-line/70 px-4 py-3 text-left transition cursor-pointer"
            >
              <div>
                <p className="text-sm font-bold text-ink">Sub Currency</p>
                <p className="text-xs text-ink-2">
                  Set exchange rates for foreign-currency wallets
                </p>
              </div>
              <ChevronRight className="h-4 w-4 text-ink-3 shrink-0" />
            </button>
          ) : (
            <Link
              href="/settings/sub-currencies"
              className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 hover:opacity-90 border border-line/70 px-4 py-3 transition"
            >
              <div>
                <p className="text-sm font-bold text-ink">Sub Currency</p>
                <p className="text-xs text-ink-2">
                  Set exchange rates for foreign-currency wallets
                </p>
              </div>
              <ChevronRight className="h-4 w-4 text-ink-3 shrink-0" />
            </Link>
          )}
        </section>

        {/* Monthly Start Day (Payday Cycle) */}
        <section className="rounded-3xl bg-surface border border-line/60 card-shadow p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-ink">Monthly Start Day</h2>
            <p className="text-xs text-ink-2 mt-0.5">
              Applies to Dashboard, Ledger, and Budgets. Current cycle:{" "}
              <span className="text-accent-ink font-bold">
                {formatCycleRange(
                  getCycleRange(getCurrentCycleMonth(new Date(), monthStartDay), monthStartDay)
                )}
              </span>
            </p>
          </div>
          <select
            value={monthStartDay}
            onChange={async (e) => {
              const nextDay = Number(e.target.value);
              await updateMonthStartDay(nextDay);
              setStatusMsg(
                nextDay === 1
                  ? "Monthly cycle reset to standard calendar month."
                  : nextDay === LAST_DAY_OF_MONTH
                  ? "Monthly cycle set to start on the last day of the previous month."
                  : `Monthly cycle updated to start on day ${nextDay}.`
              );
            }}
            className="w-full sm:w-72 rounded-2xl bg-surface-2 border border-line px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-accent"
          >
            <option value={1}>1st (Calendar Month)</option>
            {Array.from({ length: 27 }, (_, i) => i + 2).map((d) => {
              const suffix =
                d === 2 || d === 22
                  ? "nd"
                  : d === 3 || d === 23
                  ? "rd"
                  : d === 21
                  ? "st"
                  : "th";
              return (
                <option key={d} value={d}>
                  {d}
                  {suffix} of month
                </option>
              );
            })}
            <option value={LAST_DAY_OF_MONTH}>Last day of previous month</option>
          </select>
        </section>

        {/* Import / Export */}
        <section className="rounded-3xl bg-surface border border-line/60 card-shadow p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-ink">Import &amp; Export</h2>
            <p className="text-xs text-ink-2 mt-0.5">
              Export your ledger to CSV/JSON or bulk-import transactions from a CSV file.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 rounded-2xl bg-surface-2 hover:opacity-90 border border-line px-4 py-2.5 text-sm font-bold text-ink transition cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4 text-income" />
              Export CSV
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-2 rounded-2xl bg-surface-2 hover:opacity-90 border border-line px-4 py-2.5 text-sm font-bold text-ink transition cursor-pointer"
            >
              <FileJson className="h-4 w-4 text-transfer" />
              Export JSON Backup
            </button>

            <button
              type="button"
              disabled={importing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-2xl bg-accent-soft hover:opacity-90 disabled:opacity-50 border border-accent-border px-4 py-2.5 text-sm font-bold text-accent-ink transition cursor-pointer"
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
              className="inline-flex items-center gap-2 rounded-2xl bg-transfer-soft hover:opacity-90 disabled:opacity-50 border border-transfer/30 px-4 py-2.5 text-sm font-bold text-transfer transition cursor-pointer"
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

          <p className="text-[11px] text-ink-3">
            CSV columns supported: <code>date, type, amount, wallet, to_wallet, category, note</code>
          </p>
        </section>

        {/* Danger Zone / Reset Data */}
        <section className="rounded-3xl bg-surface border border-expense/30 card-shadow p-5 space-y-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-expense" />
            <h2 className="text-base font-bold text-ink">Reset Data</h2>
          </div>
          <p className="text-xs text-ink-2 leading-relaxed">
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
              className="inline-flex items-center gap-2 rounded-2xl bg-expense-soft hover:opacity-90 border border-expense/35 px-4 py-2.5 text-sm font-bold text-expense transition cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              Reset All Data
            </button>

            {lastResetBackup && (
              <>
                <button
                  type="button"
                  onClick={async () => {
                    const stamp = fileStamp(new Date(lastResetBackup.savedAt));
                    await saveAndShare(
                      `dompet-pre-reset-backup-${stamp}.json`,
                      lastResetBackup.json,
                      "application/json"
                    );
                  }}
                  className="inline-flex items-center gap-2 rounded-2xl bg-surface-2 hover:opacity-90 border border-line px-4 py-2.5 text-xs font-bold text-ink transition cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-income" />
                  Download Last Auto-Backup (
                  {new Date(lastResetBackup.savedAt).toLocaleString()})
                </button>
                <button
                  type="button"
                  disabled={importing}
                  onClick={async () => {
                    setStatusMsg(null);
                    setErrorMsg(null);
                    setImporting(true);
                    try {
                      const res = await importJson(lastResetBackup.json);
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
                  className="inline-flex items-center gap-2 rounded-2xl bg-income-soft hover:opacity-90 disabled:opacity-50 border border-income/30 px-4 py-2.5 text-xs font-bold text-income transition cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {importing ? "Restoring..." : "Restore Last Auto-Backup"}
                </button>
              </>
            )}
          </div>
        </section>

        {/* Version & Changelog */}
        <section className="rounded-3xl bg-surface border border-line/60 card-shadow p-5 space-y-4">
          <button
            type="button"
            onClick={() => setChangelogOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-2xl bg-surface-2 flex items-center justify-center text-ink-2">
                <History className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-ink">About Dompet</h2>
                  <span className="rounded-full bg-accent-soft border border-accent-border px-2.5 py-0.5 text-[11px] font-bold text-accent-ink font-mono">
                    v{APP_VERSION}
                  </span>
                </div>
                <p className="text-xs text-ink-2">
                  View release notes &amp; changelog
                </p>
              </div>
            </div>
            <ChevronDown
              className={`h-4 w-4 text-ink-3 transition-transform ${
                changelogOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {changelogOpen && (
            <div className="pt-3 border-t border-line space-y-4 max-h-96 overflow-y-auto pr-1 animate-panel">
              {CHANGELOG.map((entry) => (
                <div key={entry.version} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-ink">
                      v{entry.version} — {entry.title}
                    </span>
                    <span className="text-[11px] text-ink-3 font-mono">
                      {entry.date}
                    </span>
                  </div>
                  <ul className="list-disc list-inside space-y-1 text-xs text-ink-2">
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

      <AnimatedModal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        panelClassName="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-surface border border-expense/35 p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-center gap-2 text-expense">
          <AlertTriangle className="h-5 w-5" />
          <h2 className="text-lg font-extrabold text-ink">Confirm Data Reset</h2>
        </div>

        <p className="text-xs text-ink-2 leading-relaxed">
          This will automatically save a local JSON backup first, then delete all your{" "}
          <strong className="text-ink">wallets, transactions, and budgets</strong>. Your profile and categories
          will remain intact.
        </p>

        <form onSubmit={handleConfirmReset} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-ink-2">
              Type <code className="text-expense font-bold">RESET</code> to confirm
            </label>
            <input
              type="text"
              required
              value={resetConfirmText}
              onChange={(e) => setResetConfirmText(e.target.value)}
              placeholder="RESET"
              className="mt-1.5 w-full rounded-2xl bg-surface-2 border border-line px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-3 focus:outline-none focus:border-expense"
            />
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setResetModalOpen(false)}
              className="flex-1 rounded-2xl bg-surface-2 border border-line hover:opacity-90 py-2.5 text-sm font-bold text-ink transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                resetting || resetConfirmText.trim().toUpperCase() !== "RESET"
              }
              className="flex-1 rounded-2xl bg-expense hover:opacity-90 disabled:opacity-40 py-2.5 text-sm font-bold text-white transition cursor-pointer"
            >
              {resetting ? "Backing up & resetting..." : "Backup & Reset"}
            </button>
          </div>
        </form>
      </AnimatedModal>
      <AnimatedModal
        open={pendingRestoreJson !== null}
        onClose={() => setPendingRestoreJson(null)}
        panelClassName="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-surface border border-transfer/35 p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-center gap-2 text-transfer">
          <FileJson className="h-5 w-5" />
          <h2 className="text-lg font-extrabold text-ink">Restore JSON Backup?</h2>
        </div>

        <p className="text-xs text-ink-2 leading-relaxed">
          This replaces all current wallets, categories, transactions, and budgets with
          the selected backup file. A safety snapshot of your current data will be saved
          first.
        </p>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPendingRestoreJson(null)}
            className="flex-1 rounded-2xl bg-surface-2 border border-line hover:opacity-90 py-2.5 text-sm font-bold text-ink transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={importing}
            onClick={handleConfirmRestore}
            className="flex-1 rounded-2xl bg-transfer hover:opacity-90 disabled:opacity-40 py-2.5 text-sm font-bold text-white transition cursor-pointer"
          >
            {importing ? "Restoring..." : "Replace & Restore"}
          </button>
        </div>
      </AnimatedModal>
    </>
  );
}
