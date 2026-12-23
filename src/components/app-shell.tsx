"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  Home,
  PieChart,
  Plus,
  Settings,
  Wallet,
} from "lucide-react";
import { TransactionModal } from "./transaction-modal";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: Home },
  { href: "/transactions/", label: "Ledger", icon: ArrowLeftRight },
  { href: "/wallets/", label: "Wallets", icon: Wallet },
  { href: "/budgets/", label: "Budgets", icon: PieChart },
  { href: "/settings/", label: "Settings", icon: Settings },
];

const MOBILE_NAV_ITEMS = NAV_ITEMS.slice(0, 4);

export function AppShell({
  children,
  onFabClick,
  fabLabel = "Add transaction",
  fabIcon,
}: {
  children: React.ReactNode;
  onFabClick?: () => void;
  fabLabel?: string;
  fabIcon?: React.ReactNode;
}) {
  const rawPathname = usePathname();
  const pathname =
    rawPathname && rawPathname.length > 1
      ? rawPathname.replace(/\/+$/, "")
      : rawPathname || "/";

  const [quickAddOpen, setQuickAddOpen] = useState(false);

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-surface-nav border-r border-line p-4 justify-between">
        <div className="space-y-6">
          <div className="flex items-center justify-between px-2 pt-1">
            <Link href="/" className="flex items-center gap-2.5">
              <Image
                src="/logo.png"
                alt="Dompet"
                width={36}
                height={36}
                className="h-9 w-9 rounded-2xl object-cover"
              />
              <div>
                <span className="text-base font-bold tracking-tight text-ink block leading-none">
                  Dompet
                </span>
                <span className="text-[11px] text-ink-3">Personal Finance</span>
              </div>
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-accent hover:bg-accent-hover text-accent-fg font-bold py-2.5 px-4 text-sm transition accent-shadow cursor-pointer"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            Quick Add
          </button>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const normalizedHref =
                item.href.length > 1 ? item.href.replace(/\/+$/, "") : item.href;
              const active = pathname === normalizedHref;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition ${
                    active
                      ? "bg-accent-soft text-accent-ink border border-accent-border"
                      : "text-ink-2 hover:text-ink hover:bg-surface-2 border border-transparent"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? "text-accent-ink" : ""}`} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-line pt-4">
          <div className="flex items-center justify-between px-3 py-2 rounded-2xl bg-surface-2 border border-line">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink truncate">
                Personal Account
              </p>
              <p className="text-[11px] text-ink-3 truncate">
                Local device
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 md:pl-64 pb-28 md:pb-10">
        <div className="max-w-6xl mx-auto px-5 py-4 sm:p-6 lg:p-8">{children}</div>
      </main>

      {/* Mobile Floating Pill Bottom Nav */}
      <div className="md:hidden fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 px-5 pointer-events-none flex justify-center">
        <nav className="pointer-events-auto w-full max-w-md rounded-full bg-surface-nav border border-line/80 nav-shadow px-2 py-1 grid grid-cols-4">
          {MOBILE_NAV_ITEMS.map((item) => {
            const normalizedHref =
              item.href.length > 1 ? item.href.replace(/\/+$/, "") : item.href;
            const active = pathname === normalizedHref;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                title={item.label}
                className={`w-full py-3 flex items-center justify-center transition-colors active:scale-95 ${
                  active
                    ? "text-accent-ink"
                    : "text-ink-3 hover:text-ink-2"
                }`}
              >
                <Icon
                  className={`h-6 w-6 transition-transform duration-200 ${
                    active ? "scale-[1.18] stroke-[2.25]" : "scale-100"
                  }`}
                />
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Floating Action Button (when explicitly provided on sub-pages) */}
      {onFabClick && (
        <button
          type="button"
          onClick={onFabClick}
          aria-label={fabLabel}
          className="fixed right-5 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] md:bottom-8 md:right-8 z-40 h-14 w-14 rounded-full bg-accent hover:bg-accent-hover active:scale-95 text-accent-fg accent-shadow flex items-center justify-center transition cursor-pointer"
        >
          {fabIcon ?? <Plus className="h-6 w-6 stroke-[2.5]" />}
        </button>
      )}

      <TransactionModal open={quickAddOpen} onClose={() => setQuickAddOpen(false)} />
    </div>
  );
}
