"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  Cloud,
  CloudOff,
  LayoutDashboard,
  LogOut,
  PieChart,
  Plus,
  RefreshCw,
  Settings,
  Wallet,
} from "lucide-react";
import { useFinance } from "./finance-provider";
import { TransactionModal } from "./transaction-modal";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/transactions", label: "Ledger", icon: ArrowLeftRight },
  { href: "/wallets", label: "Wallets", icon: Wallet },
  { href: "/budgets", label: "Budgets", icon: PieChart },
  { href: "/settings", label: "Settings", icon: Settings },
];

const MOBILE_NAV_ITEMS = NAV_ITEMS.slice(0, 4);

export function AppShell({
  children,
  onFabClick,
  fabLabel = "Add transaction",
}: {
  children: React.ReactNode;
  onFabClick?: () => void;
  fabLabel?: string;
}) {
  const pathname = usePathname();
  const {
    isDemo,
    syncStatus,
    pendingOfflineCount,
    profile,
    quickAddOpen,
    setQuickAddOpen,
    refreshData,
    signOut,
  } = useFinance();

  const syncBadge = () => {
    if (isDemo) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 border border-amber-500/25 px-2.5 py-1 text-[11px] font-medium text-amber-300">
          <CloudOff className="h-3 w-3" />
          Demo Mode
        </span>
      );
    }
    if (syncStatus === "offline") {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 border border-amber-500/25 px-2.5 py-1 text-[11px] font-medium text-amber-300">
          <CloudOff className="h-3 w-3" />
          Offline{pendingOfflineCount > 0 ? ` (${pendingOfflineCount} queued)` : ""}
        </span>
      );
    }
    if (syncStatus === "syncing") {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/10 border border-sky-500/25 px-2.5 py-1 text-[11px] font-medium text-sky-300">
          <RefreshCw className="h-3 w-3 animate-spin" />
          Syncing
        </span>
      );
    }
    if (syncStatus === "error") {
      return (
        <button
          type="button"
          onClick={() => refreshData()}
          className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/10 border border-rose-500/25 px-2.5 py-1 text-[11px] font-medium text-rose-300"
        >
          <CloudOff className="h-3 w-3" />
          Retry Sync
        </button>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
        <Cloud className="h-3 w-3" />
        Synced
      </span>
    );
  };

  const syncIconBadge = () => {
    if (isDemo) {
      return (
        <span
          title="Demo Mode"
          aria-label="Demo Mode"
          className="rounded-xl p-2 bg-amber-500/10 border border-amber-500/25 text-amber-300"
        >
          <CloudOff className="h-4 w-4" />
        </span>
      );
    }
    if (syncStatus === "offline") {
      return (
        <span
          title={`Offline${pendingOfflineCount > 0 ? ` (${pendingOfflineCount} queued)` : ""}`}
          aria-label="Offline"
          className="relative rounded-xl p-2 bg-amber-500/10 border border-amber-500/25 text-amber-300"
        >
          <CloudOff className="h-4 w-4" />
          {pendingOfflineCount > 0 && (
            <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-amber-400 text-[10px] font-bold text-slate-950 flex items-center justify-center">
              {pendingOfflineCount}
            </span>
          )}
        </span>
      );
    }
    if (syncStatus === "syncing") {
      return (
        <span
          title="Syncing"
          aria-label="Syncing"
          className="rounded-xl p-2 bg-sky-500/10 border border-sky-500/25 text-sky-300"
        >
          <RefreshCw className="h-4 w-4 animate-spin" />
        </span>
      );
    }
    if (syncStatus === "error") {
      return (
        <button
          type="button"
          onClick={() => refreshData()}
          title="Sync error — tap to retry"
          aria-label="Retry sync"
          className="rounded-xl p-2 bg-rose-500/10 border border-rose-500/25 text-rose-300 cursor-pointer"
        >
          <CloudOff className="h-4 w-4" />
        </button>
      );
    }
    return (
      <span
        title="Synced"
        aria-label="Synced"
        className="rounded-xl p-2 bg-emerald-500/10 border border-emerald-500/25 text-emerald-300"
      >
        <Cloud className="h-4 w-4" />
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-[#0c121e] border-r border-slate-800/80 p-4 justify-between">
        <div className="space-y-6">
          <div className="flex items-center justify-between px-2 pt-1">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <span className="text-base font-bold tracking-tight text-white block leading-none">
                  Dompet
                </span>
                <span className="text-[11px] text-slate-500">Personal Finance</span>
              </div>
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold py-2.5 px-4 text-sm transition shadow-lg shadow-emerald-500/10 cursor-pointer"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            Quick Add
          </button>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    active
                      ? "bg-emerald-500/12 text-white border border-emerald-500/25 shadow-sm"
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 border border-transparent"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? "text-emerald-400" : ""}`} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-slate-800/80 pt-4">
          <div className="flex items-center justify-between px-1">{syncBadge()}</div>
          <div className="flex items-center justify-between px-2 py-1.5 rounded-xl bg-[#090d16] border border-slate-800/80">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-200 truncate">
                {profile?.full_name || "Personal Account"}
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                {profile?.email || "Local device"}
              </p>
            </div>
            {!isDemo && (
              <button
                type="button"
                onClick={signOut}
                title="Sign out"
                className="rounded-lg p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Header (Dashboard only) */}
      {pathname === "/" && (
        <header className="md:hidden sticky top-0 z-30 flex items-center justify-between bg-[#090d16]/90 backdrop-blur-md border-b border-slate-800/80 px-4 py-3">
          <Link href="/" className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Wallet className="h-4 w-4" />
            </div>
            <span className="font-bold text-white tracking-tight">Dompet</span>
          </Link>
          <div className="flex items-center gap-2">
            {syncIconBadge()}
            <Link
              href="/settings"
              aria-label="Settings"
              title="Settings"
              className="rounded-xl p-2 bg-[#0f1624] border border-slate-800/80 text-slate-300 hover:text-white hover:bg-slate-800 transition"
            >
              <Settings className="h-4 w-4" />
            </Link>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main className="flex-1 md:pl-64 pb-20 md:pb-10">
        <div key={pathname} className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 animate-page">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Nav (4 icon-only tabs, full-width hit targets) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0c121e]/95 backdrop-blur-xl border-t border-slate-800/80 px-1 pt-1 pb-[calc(0.35rem+env(safe-area-inset-bottom))] grid grid-cols-4">
        {MOBILE_NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              title={item.label}
              className={`w-full py-3 flex items-center justify-center rounded-xl transition active:scale-95 ${
                active
                  ? "text-emerald-400 bg-emerald-500/10"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Icon className="h-5 w-5" />
            </Link>
          );
        })}
      </nav>

      {/* Floating Action Button on main finance tabs */}
      {(pathname === "/" ||
        pathname === "/transactions" ||
        pathname === "/wallets" ||
        pathname === "/budgets") && (
        <button
          type="button"
          onClick={() => (onFabClick ? onFabClick() : setQuickAddOpen(true))}
          aria-label={fabLabel}
          className="fixed right-5 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-8 md:right-8 z-40 h-14 w-14 rounded-full bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 shadow-xl shadow-emerald-500/25 flex items-center justify-center transition cursor-pointer"
        >
          <Plus className="h-6 w-6 stroke-[2.5]" />
        </button>
      )}

      <TransactionModal open={quickAddOpen} onClose={() => setQuickAddOpen(false)} />
    </div>
  );
}
