"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeftRight,
  Check,
  Home,
  PieChart,
  Plus,
  Settings,
  Wallet,
} from "lucide-react";
import { TransactionModal } from "./transaction-modal";
import { ParallaxScreen, useParallaxDepth } from "./parallax-screen";
import { DashboardTab } from "./tabs/dashboard-tab";
import { TransactionsTab, type LedgerFilterRequest } from "./tabs/transactions-tab";
import { WalletsTab } from "./tabs/wallets-tab";
import { BudgetsTab } from "./tabs/budgets-tab";
import { SettingsView } from "./views/settings-view";
import { SubCurrenciesView } from "./views/sub-currencies-view";
import { CategoriesView } from "./views/categories-view";

const MAIN_TABS = [
  { href: "/", label: "Dashboard", icon: Home },
  { href: "/transactions/", label: "Ledger", icon: ArrowLeftRight },
  { href: "/wallets/", label: "Wallets", icon: Wallet },
  { href: "/budgets/", label: "Budgets", icon: PieChart },
] as const;

const SWIPE_EDGE_GUARD_PX = 24;
const SWIPE_COMMIT_RATIO = 0.22;
const SWIPE_COMMIT_VELOCITY = 0.45; // px/ms

function isInsideHorizontalScroller(el: HTMLElement | null): boolean {
  let curr = el;
  while (curr && curr !== document.body) {
    if (curr.scrollWidth > curr.clientWidth + 4) {
      const style = window.getComputedStyle(curr);
      if (style.overflowX === "auto" || style.overflowX === "scroll") {
        return true;
      }
    }
    curr = curr.parentElement;
  }
  return false;
}

export function MainTabsPager({ initialTab = 0 }: { initialTab?: number }) {
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [subCurrenciesOpen, setSubCurrenciesOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);

  const parallaxDepth = useParallaxDepth();
  const isShifted = parallaxDepth > 0;

  const handleOpenSettings = useCallback(() => setSettingsOpen(true), []);
  const handleCloseSettings = useCallback(() => {
    setSubCurrenciesOpen(false);
    setSettingsOpen(false);
  }, []);
  const handleOpenSubCurrencies = useCallback(() => setSubCurrenciesOpen(true), []);
  const handleCloseSubCurrencies = useCallback(() => setSubCurrenciesOpen(false), []);
  const handleOpenCategories = useCallback(() => setCategoriesOpen(true), []);
  const handleCloseCategories = useCallback(() => setCategoriesOpen(false), []);

  const [activeIndex, setActiveIndex] = useState(initialTab);
  const [animateSlide, setAnimateSlide] = useState(false);
  const [secondaryMounted, setSecondaryMounted] = useState(initialTab >= 2);
  const [walletsReorderMode, setWalletsReorderMode] = useState(false);
  const [ledgerFilterRequest, setLedgerFilterRequest] =
    useState<LedgerFilterRequest | null>(null);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const walletsFabRef = useRef<(() => void) | null>(null);
  const budgetsFabRef = useRef<(() => void) | null>(null);

  const activeIndexRef = useRef(activeIndex);
  const disableSwipeRef = useRef(false);
  const urlSyncTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (urlSyncTimerRef.current !== null) {
        window.clearTimeout(urlSyncTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  // Mount Dashboard and Ledger first; defer Wallets & Budgets until after first paint
  useEffect(() => {
    if (secondaryMounted) return;
    const timer = window.setTimeout(() => {
      setSecondaryMounted(true);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [secondaryMounted]);

  useEffect(() => {
    disableSwipeRef.current = activeIndex === 2 && walletsReorderMode;
  }, [activeIndex, walletsReorderMode]);

  const syncUrl = useCallback((idx: number, deferMs = 0) => {
    if (typeof window === "undefined") return;
    if (urlSyncTimerRef.current !== null) {
      window.clearTimeout(urlSyncTimerRef.current);
      urlSyncTimerRef.current = null;
    }
    const apply = () => {
      const target = MAIN_TABS[idx]?.href ?? "/";
      if (window.location.pathname !== target) {
        window.history.replaceState(window.history.state, "", target);
      }
    };
    if (deferMs > 0) {
      urlSyncTimerRef.current = window.setTimeout(() => {
        urlSyncTimerRef.current = null;
        apply();
      }, deferMs);
    } else {
      apply();
    }
  }, []);

  const selectTabInstant = useCallback(
    (nextIdx: number) => {
      if (nextIdx < 0 || nextIdx >= MAIN_TABS.length) return;
      const current = activeIndexRef.current;
      if (nextIdx === current) return;
      if (trackRef.current) {
        trackRef.current.style.transition = "none";
        trackRef.current.style.transform = `translate3d(${-nextIdx * 100}%, 0, 0)`;
      }
      setAnimateSlide(false);
      if (nextIdx >= 2) setSecondaryMounted(true);
      setActiveIndex(nextIdx);
      syncUrl(nextIdx);
    },
    [syncUrl]
  );

  const handleSelectCategoryFilter = useCallback(
    (filter: { month?: string; category: string }) => {
      setLedgerFilterRequest({
        id: Date.now(),
        month: filter.month,
        category: filter.category,
      });
      selectTabInstant(1);
    },
    [selectTabInstant]
  );

  // Native non-passive horizontal swipe engine (60fps direct transform, locked vertical axis)
  useEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track) return;

    let startX = 0;
    let startY = 0;
    let startT = 0;
    let lastDx = 0;
    let axis: "x" | "y" | null = null;
    let tracking = false;

    function onTouchStart(e: TouchEvent) {
      if (window.innerWidth >= 768) return;
      if (disableSwipeRef.current || e.touches.length !== 1) return;

      const touch = e.touches[0];
      if (
        touch.clientX < SWIPE_EDGE_GUARD_PX ||
        touch.clientX > window.innerWidth - SWIPE_EDGE_GUARD_PX
      ) {
        return;
      }

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.closest("input, textarea, select") || isInsideHorizontalScroller(target))
      ) {
        return;
      }

      startX = touch.clientX;
      startY = touch.clientY;
      startT = Date.now();
      lastDx = 0;
      axis = null;
      tracking = true;
    }

    function onTouchMove(e: TouchEvent) {
      if (!tracking || e.touches.length !== 1 || !track) return;
      const touch = e.touches[0];
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;

      if (axis === null) {
        if (Math.hypot(dx, dy) < 8) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.15) {
          axis = "x";
          track.style.transition = "none";
        } else {
          axis = "y";
          tracking = false;
          return;
        }
      }

      if (axis === "x") {
        e.preventDefault();
        lastDx = dx;
        const curr = activeIndexRef.current;
        const atLeftEdge = curr === 0 && dx > 0;
        const atRightEdge = curr === MAIN_TABS.length - 1 && dx < 0;
        const effectiveDx = atLeftEdge || atRightEdge ? dx * 0.25 : dx;
        track.style.transform = `translate3d(calc(${-curr * 100}% + ${effectiveDx}px), 0, 0)`;
      }
    }

    function onTouchEnd() {
      if (!tracking) return;
      tracking = false;
      if (axis !== "x" || !track || !viewport) return;

      const curr = activeIndexRef.current;
      const width = viewport.clientWidth || window.innerWidth || 360;
      const elapsed = Math.max(1, Date.now() - startT);
      const velocity = lastDx / elapsed;

      let nextIdx = curr;
      if (
        (lastDx <= -width * SWIPE_COMMIT_RATIO || velocity <= -SWIPE_COMMIT_VELOCITY) &&
        curr < MAIN_TABS.length - 1
      ) {
        nextIdx = curr + 1;
      } else if (
        (lastDx >= width * SWIPE_COMMIT_RATIO || velocity >= SWIPE_COMMIT_VELOCITY) &&
        curr > 0
      ) {
        nextIdx = curr - 1;
      }

      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      track.style.transition = reducedMotion
        ? "none"
        : "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)";
      track.style.transform = `translate3d(${-nextIdx * 100}%, 0, 0)`;

      if (nextIdx !== curr) {
        setAnimateSlide(!reducedMotion);
        setActiveIndex(nextIdx);
        // Defer Next.js-patched replaceState until after the 260ms settle animation finishes
        syncUrl(nextIdx, reducedMotion ? 0 : 280);
      }
    }

    viewport.addEventListener("touchstart", onTouchStart, { passive: true });
    viewport.addEventListener("touchmove", onTouchMove, { passive: false });
    viewport.addEventListener("touchend", onTouchEnd, { passive: true });
    viewport.addEventListener("touchcancel", onTouchEnd, { passive: true });

    return () => {
      viewport.removeEventListener("touchstart", onTouchStart);
      viewport.removeEventListener("touchmove", onTouchMove);
      viewport.removeEventListener("touchend", onTouchEnd);
      viewport.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [syncUrl]);

  function handleFabClick() {
    if (activeIndex === 2) {
      walletsFabRef.current?.();
    } else if (activeIndex === 3) {
      budgetsFabRef.current?.();
    } else {
      setQuickAddOpen(true);
    }
  }

  const fabLabel =
    activeIndex === 2
      ? walletsReorderMode
        ? "Done reordering"
        : "Add wallet"
      : activeIndex === 3
      ? "Set budget"
      : "Add transaction";

  const fabIcon =
    activeIndex === 2 && walletsReorderMode ? (
      <Check className="h-6 w-6 stroke-[2.5]" />
    ) : (
      <Plus className="h-6 w-6 stroke-[2.5]" />
    );

  return (
    <div
      style={
        isShifted
          ? {
              transform: "translate3d(-25%, 0, 0)",
              transition: "transform 380ms cubic-bezier(0.32, 0.72, 0, 1)",
              willChange: "transform",
            }
          : {
              transform: "translate3d(0, 0, 0)",
              transition: "transform 340ms cubic-bezier(0.32, 0.72, 0, 1)",
            }
      }
      className="h-[100dvh] md:h-auto md:min-h-screen bg-canvas text-ink flex flex-col md:flex-row overflow-hidden md:overflow-visible md:!transform-none md:!transition-none"
    >
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-surface-nav border-r border-line p-4 justify-between">
        <div className="space-y-6">
          <div className="flex items-center justify-between px-2 pt-1">
            <button
              type="button"
              onClick={() => selectTabInstant(0)}
              className="flex items-center gap-2.5 text-left cursor-pointer"
            >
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
            </button>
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
            {MAIN_TABS.map((item, idx) => {
              const active = activeIndex === idx;
              const Icon = item.icon;
              return (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => selectTabInstant(idx)}
                  className={`w-full flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition cursor-pointer ${
                    active
                      ? "bg-accent-soft text-accent-ink border border-accent-border"
                      : "text-ink-2 hover:text-ink hover:bg-surface-2 border border-transparent"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? "text-accent-ink" : ""}`} />
                  {item.label}
                </button>
              );
            })}
            <Link
              href="/settings/"
              className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition text-ink-2 hover:text-ink hover:bg-surface-2 border border-transparent"
            >
              <Settings className="h-4 w-4" />
              Settings
            </Link>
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

      {/* Main Content Pager Viewport */}
      <main
        ref={viewportRef}
        className="flex-1 md:pl-64 h-full overflow-hidden md:overflow-visible"
      >
        <div
          ref={trackRef}
          style={{
            transform: `translate3d(${-activeIndex * 100}%, 0, 0)`,
            transition: animateSlide
              ? "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)"
              : "none",
          }}
          className="flex h-full w-full will-change-transform md:block md:!transform-none md:!transition-none"
        >
          <section
            style={{ contain: "layout paint style", transform: "translateZ(0)" }}
            className={`w-full shrink-0 h-full overflow-y-auto overscroll-y-contain pb-28 md:pb-10 md:h-auto md:overflow-visible ${
              activeIndex !== 0 ? "md:hidden" : ""
            }`}
          >
            <DashboardTab
              onNavigateTab={selectTabInstant}
              onSelectCategoryFilter={handleSelectCategoryFilter}
              onOpenSettings={handleOpenSettings}
            />
          </section>

          <section
            style={{ contain: "layout paint style", transform: "translateZ(0)" }}
            className={`w-full shrink-0 h-full overflow-y-auto overscroll-y-contain pb-28 md:pb-10 md:h-auto md:overflow-visible ${
              activeIndex !== 1 ? "md:hidden" : ""
            }`}
          >
            <TransactionsTab filterRequest={ledgerFilterRequest} />
          </section>

          <section
            style={{ contain: "layout paint style", transform: "translateZ(0)" }}
            className={`w-full shrink-0 h-full overflow-y-auto overscroll-y-contain pb-28 md:pb-10 md:h-auto md:overflow-visible ${
              activeIndex !== 2 ? "md:hidden" : ""
            }`}
          >
            {secondaryMounted && (
              <WalletsTab
                fabActionRef={walletsFabRef}
                onReorderModeChange={setWalletsReorderMode}
                onOpenCategories={handleOpenCategories}
              />
            )}
          </section>

          <section
            style={{ contain: "layout paint style", transform: "translateZ(0)" }}
            className={`w-full shrink-0 h-full overflow-y-auto overscroll-y-contain pb-28 md:pb-10 md:h-auto md:overflow-visible ${
              activeIndex !== 3 ? "md:hidden" : ""
            }`}
          >
            {secondaryMounted && <BudgetsTab fabActionRef={budgetsFabRef} />}
          </section>
        </div>
      </main>

      {/* Mobile Floating Pill Bottom Nav */}
      <div className="md:hidden fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 px-5 pointer-events-none flex justify-center">
        <nav className="pointer-events-auto relative w-full max-w-md rounded-full bg-surface-nav border border-line/80 nav-shadow px-2 py-1 grid grid-cols-4">
          {/* Sliding soft pastel pill indicator */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-2 inset-y-1 flex items-center"
          >
            <div
              style={{
                width: "25%",
                transform: `translate3d(${activeIndex * 100}%, 0, 0)`,
                transition: "transform 380ms cubic-bezier(0.34, 1.25, 0.64, 1)",
              }}
              className="h-full flex items-center justify-center will-change-transform motion-reduce:transition-none"
            >
              <span className="h-10 w-14 rounded-full bg-accent-soft" />
            </div>
          </div>
          {MAIN_TABS.map((item, idx) => {
            const active = activeIndex === idx;
            const Icon = item.icon;
            return (
              <button
                key={item.href}
                type="button"
                onClick={() => selectTabInstant(idx)}
                aria-label={item.label}
                title={item.label}
                className={`relative z-10 w-full py-3 flex items-center justify-center transition-colors duration-200 active:scale-90 cursor-pointer ${
                  active
                    ? "text-accent-ink"
                    : "text-ink-3 hover:text-ink-2"
                }`}
              >
                <Icon
                  style={{
                    transform: active
                      ? "translate3d(0, -1.5px, 0) scale(1.16)"
                      : "translate3d(0, 0, 0) scale(1)",
                    transition: active
                      ? "transform 380ms cubic-bezier(0.34, 1.56, 0.64, 1)"
                      : "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
                  }}
                  className={`h-6 w-6 will-change-transform motion-reduce:transition-none ${
                    active ? "stroke-[2.25]" : ""
                  }`}
                />
              </button>
            );
          })}
        </nav>
      </div>

      {/* Floating Action Button */}
      <button
        type="button"
        onClick={handleFabClick}
        aria-label={fabLabel}
        className="fixed right-5 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] md:bottom-8 md:right-8 z-40 h-14 w-14 rounded-full bg-accent hover:bg-accent-hover active:scale-95 text-accent-fg accent-shadow flex items-center justify-center transition cursor-pointer"
      >
        {fabIcon}
      </button>

      {/* Subtle dim scrim while a ParallaxScreen is open */}
      <div
        aria-hidden="true"
        className={`md:hidden pointer-events-none fixed inset-0 z-40 bg-black/25 transition-opacity duration-250 ${
          isShifted ? "opacity-100" : "opacity-0"
        }`}
      />

      <TransactionModal open={quickAddOpen} onClose={() => setQuickAddOpen(false)} />

      <ParallaxScreen
        open={settingsOpen}
        onClose={handleCloseSettings}
        shifted={subCurrenciesOpen}
        className="overflow-y-auto overscroll-y-contain"
      >
        <div className="max-w-3xl mx-auto px-5 py-4 pb-10">
          <SettingsView
            onBack={handleCloseSettings}
            onOpenSubCurrencies={handleOpenSubCurrencies}
          />
        </div>
      </ParallaxScreen>

      <ParallaxScreen
        open={subCurrenciesOpen}
        onClose={handleCloseSubCurrencies}
        zIndex={55}
        className="overflow-y-auto overscroll-y-contain"
      >
        <div className="max-w-3xl mx-auto px-5 py-4 pb-10">
          <SubCurrenciesView onBack={handleCloseSubCurrencies} />
        </div>
      </ParallaxScreen>

      <ParallaxScreen
        open={categoriesOpen}
        onClose={handleCloseCategories}
        className="overflow-y-auto overscroll-y-contain"
      >
        <div className="max-w-3xl mx-auto px-5 py-4 pb-10">
          <CategoriesView onBack={handleCloseCategories} />
        </div>
      </ParallaxScreen>
    </div>
  );
}
