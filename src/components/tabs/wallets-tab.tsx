"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Tag } from "lucide-react";
import { useFinance } from "@/components/finance-provider";
import { formatCurrency } from "@/lib/currency";
import { sumMoney } from "@/lib/finance-math";
import { WALLET_TYPES, WalletFormModal } from "@/components/wallet-form-modal";
import type { Wallet } from "@/lib/types";

export interface WalletsTabProps {
  fabActionRef: React.MutableRefObject<(() => void) | null>;
  onReorderModeChange: (active: boolean) => void;
  onOpenCategories?: () => void;
}

export const WalletsTab = React.memo(function WalletsTab({
  fabActionRef,
  onReorderModeChange,
  onOpenCategories,
}: WalletsTabProps) {
  const { wallets, currency, updateWallet, reorderWallets } = useFinance();

  const [reorderMode, setReorderMode] = useState(false);
  const [draftOrder, setDraftOrder] = useState<string[]>([]);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const dragAnchorYRef = useRef<number>(0);
  const dragOffsetYRef = useRef<number>(0);
  const suppressClickRef = useRef(false);
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const prevTopsRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    onReorderModeChange(reorderMode);
  }, [reorderMode, onReorderModeChange]);

  const orderedWallets = useMemo(() => {
    if (!reorderMode || draftOrder.length === 0) return wallets;
    const byId = new Map(wallets.map((w) => [w.id, w]));
    const arranged = draftOrder.map((id) => byId.get(id)).filter((w): w is Wallet => Boolean(w));
    const missing = wallets.filter((w) => !draftOrder.includes(w.id));
    return [...arranged, ...missing];
  }, [wallets, reorderMode, draftOrder]);

  useLayoutEffect(() => {
    if (!reorderMode || prevTopsRef.current.size === 0) return;
    const prevTops = prevTopsRef.current;
    prevTopsRef.current = new Map();
    for (const [id, el] of cardRefs.current.entries()) {
      const oldTop = prevTops.get(id);
      if (oldTop === undefined) continue;
      const newTop = el.getBoundingClientRect().top;
      const dy = oldTop - newTop;
      if (id === draggingId) {
        if (dy !== 0) {
          dragAnchorYRef.current -= dy;
          dragOffsetYRef.current += dy;
          el.style.transition = "none";
          el.style.transform = `translate3d(0, ${dragOffsetYRef.current}px, 0) scale(1.03)`;
        }
        continue;
      }
      if (Math.abs(dy) < 1) continue;
      el.style.transition = "none";
      el.style.transform = `translate3d(0, ${dy}px, 0) scale(0.94)`;
      el.getBoundingClientRect();
      requestAnimationFrame(() => {
        el.style.transition = "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)";
        el.style.transform = "";
      });
    }
  }, [orderedWallets, reorderMode, draggingId]);

  function snapshotTops() {
    const map = new Map<string, number>();
    for (const [id, el] of cardRefs.current.entries()) {
      map.set(id, el.getBoundingClientRect().top);
    }
    prevTopsRef.current = map;
  }

  function clearHoldTimer() {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }

  function applyDragTransform(walletId: string, offsetY: number) {
    const el = cardRefs.current.get(walletId);
    if (!el) return;
    el.style.transition = "none";
    el.style.transform = `translate3d(0, ${offsetY}px, 0) scale(1.03)`;
  }

  function clearDragTransform(walletId: string | null) {
    if (!walletId) return;
    const el = cardRefs.current.get(walletId);
    if (!el) return;
    el.style.transition = "";
    el.style.transform = "";
  }

  function handleCardPointerDown(e: React.PointerEvent, walletId: string) {
    if (reorderMode) {
      e.preventDefault();
      dragAnchorYRef.current = e.clientY;
      dragOffsetYRef.current = 0;
      setDraggingId(walletId);
      applyDragTransform(walletId, 0);
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors
      }
      return;
    }
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    clearHoldTimer();
    holdTimerRef.current = setTimeout(() => {
      suppressClickRef.current = true;
      dragAnchorYRef.current = e.clientY;
      dragOffsetYRef.current = 0;
      setDraftOrder(wallets.map((w) => w.id));
      setReorderMode(true);
      setDraggingId(walletId);
      applyDragTransform(walletId, 0);
    }, 450);
  }

  function handleCardPointerMove(e: React.PointerEvent) {
    if (!reorderMode && pointerStartRef.current) {
      const dx = Math.abs(e.clientX - pointerStartRef.current.x);
      const dy = Math.abs(e.clientY - pointerStartRef.current.y);
      if (dx > 8 || dy > 8) {
        clearHoldTimer();
      }
      return;
    }
    if (!reorderMode || !draggingId) return;
    const nextOffsetY = e.clientY - dragAnchorYRef.current;
    dragOffsetYRef.current = nextOffsetY;
    applyDragTransform(draggingId, nextOffsetY);

    let targetId: string | null = null;
    for (const [id, el] of cardRefs.current.entries()) {
      if (id === draggingId) continue;
      const r = el.getBoundingClientRect();
      if (e.clientY >= r.top && e.clientY <= r.bottom && e.clientX >= r.left && e.clientX <= r.right) {
        targetId = id;
        break;
      }
    }
    if (!targetId) return;
    snapshotTops();
    setDraftOrder((curr) => {
      const from = curr.indexOf(draggingId);
      const to = curr.indexOf(targetId);
      if (from === -1 || to === -1 || from === to) return curr;
      const next = [...curr];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }

  async function handleCardPointerEnd() {
    clearHoldTimer();
    pointerStartRef.current = null;
    if (reorderMode && draggingId) {
      clearDragTransform(draggingId);
      dragOffsetYRef.current = 0;
      setDraggingId(null);
      await reorderWallets(draftOrder);
    }
    setTimeout(() => {
      suppressClickRef.current = false;
    }, 50);
  }

  async function exitReorderMode() {
    clearHoldTimer();
    clearDragTransform(draggingId);
    dragOffsetYRef.current = 0;
    setDraggingId(null);
    if (draftOrder.length > 0) {
      await reorderWallets(draftOrder);
    }
    setReorderMode(false);
    setDraftOrder([]);
  }

  const [modalOpen, setModalOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [editing, setEditing] = useState<Wallet | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  const { netWorthBalance, totalAllBalance } = useMemo(() => {
    const active = wallets.filter((w) => !w.is_archived);
    return {
      netWorthBalance: sumMoney(
        active.filter((w) => w.include_in_net_worth !== false).map((w) => w.balance),
        currency
      ),
      totalAllBalance: sumMoney(active.map((w) => w.balance), currency),
    };
  }, [wallets, currency]);

  function openNew() {
    setEditing(null);
    setFormKey((k) => k + 1);
    setModalOpen(true);
  }

  useEffect(() => {
    fabActionRef.current = reorderMode ? exitReorderMode : openNew;
  });

  function openEdit(w: Wallet) {
    if (reorderMode || suppressClickRef.current) return;
    setEditing(w);
    setFormKey((k) => k + 1);
    setModalOpen(true);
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

  return (
    <>
      <div className="max-w-6xl mx-auto px-5 py-4 sm:p-6 lg:p-8 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">Wallets</h1>
            <p className="text-sm text-ink-2">
              Net Worth:{" "}
              <span className="text-ink font-bold font-mono tabular-nums">
                {formatCurrency(netWorthBalance, currency)}
              </span>
              {netWorthBalance !== totalAllBalance && (
                <span className="ml-2 text-xs text-ink-3">
                  (All wallets: {formatCurrency(totalAllBalance, currency)})
                </span>
              )}
            </p>
            <p className="text-[11px] text-ink-3 mt-1 font-medium">
              {reorderMode
                ? "Drag a wallet up or down, then tap ✓ when done"
                : "Hold a wallet to reorder"}
            </p>
          </div>
          {onOpenCategories ? (
            <button
              type="button"
              onClick={onOpenCategories}
              aria-label="Manage categories"
              title="Manage Categories"
              className="p-2 text-ink-2 hover:text-ink active:scale-95 transition shrink-0 cursor-pointer"
            >
              <Tag className="h-6 w-6" />
            </button>
          ) : (
            <Link
              href="/categories/"
              aria-label="Manage categories"
              title="Manage Categories"
              className="p-2 text-ink-2 hover:text-ink active:scale-95 transition shrink-0"
            >
              <Tag className="h-6 w-6" />
            </Link>
          )}
        </div>

        {pageError && (
          <div className="rounded-2xl bg-expense-soft border border-expense/30 px-4 py-3 text-xs text-expense font-semibold">
            {pageError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {orderedWallets.map((w) => {
            const typeMeta = WALLET_TYPES.find((t) => t.id === w.type) ?? WALLET_TYPES[0];
            const Icon = typeMeta.icon;
            const included = w.include_in_net_worth !== false;
            const isForeign = Boolean(w.currency && w.currency !== currency);
            const isDragging = draggingId === w.id;
            return (
              <div
                key={w.id}
                ref={(el) => {
                  if (el) cardRefs.current.set(w.id, el);
                  else cardRefs.current.delete(w.id);
                }}
                data-wallet-id={w.id}
                role="button"
                tabIndex={0}
                onPointerDown={(e) => handleCardPointerDown(e, w.id)}
                onPointerMove={handleCardPointerMove}
                onPointerUp={handleCardPointerEnd}
                onPointerCancel={handleCardPointerEnd}
                onContextMenu={(e) => e.preventDefault()}
                onClick={() => openEdit(w)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openEdit(w);
                  }
                }}
                className={`${
                  reorderMode
                    ? `touch-none select-none cursor-grab active:cursor-grabbing ${
                        isDragging
                          ? "relative z-30 will-change-transform"
                          : `transition-[transform,opacity] duration-200 ${
                              draggingId ? "scale-[0.94] opacity-80" : "scale-[0.97]"
                            }`
                      }`
                    : "transition-transform active:scale-[0.99] cursor-pointer"
                } ${w.is_archived ? "opacity-55" : ""}`}
              >
                <div
                  className={`relative overflow-hidden rounded-3xl bg-surface border card-shadow p-5 flex flex-col justify-between gap-4 ${
                    reorderMode
                      ? isDragging
                        ? "border-accent shadow-2xl"
                        : "animate-wiggle border-line-strong"
                      : "transition-colors border-line/60 hover:border-line-strong"
                  }`}
                >
                <div
                  className="absolute inset-x-0 top-0 h-1 opacity-80"
                  style={{ backgroundColor: w.color }}
                />
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="h-10 w-10 rounded-2xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${w.color}22`, color: w.color }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-ink truncate">
                        {w.name}
                      </h3>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-xs text-ink-2">{typeMeta.label}</p>
                        {!included && (
                          <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-semibold text-ink-3">
                            Excluded
                          </span>
                        )}
                        {w.is_archived && (
                          <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[10px] font-semibold text-warning">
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
                    className={`rounded-xl p-2 transition shrink-0 cursor-pointer ${
                      included
                        ? "text-accent-ink hover:bg-surface-2"
                        : "text-ink-3 hover:text-ink hover:bg-surface-2"
                    }`}
                  >
                    {included ? (
                      <Eye className="h-4 w-4" />
                    ) : (
                      <EyeOff className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <div className="pt-2.5 border-t border-line/60 flex items-baseline justify-between">
                  <span className="text-xs font-medium text-ink-3">Current Balance</span>
                  <div className="text-right">
                    {isForeign ? (
                      <>
                        <span
                          className={`text-lg font-extrabold font-mono tabular-nums block ${
                            (w.native_balance ?? 0) < 0 ? "text-expense" : "text-ink"
                          }`}
                        >
                          {formatCurrency(w.native_balance ?? w.native_opening_balance ?? 0, w.currency!)}
                        </span>
                        <span className="text-[11px] font-mono text-ink-2 tabular-nums">
                          ≈ {formatCurrency(w.balance, currency)}
                        </span>
                      </>
                    ) : (
                      <span
                        className={`text-lg font-extrabold font-mono tabular-nums block ${
                          w.balance < 0 ? "text-expense" : "text-ink"
                        }`}
                      >
                        {formatCurrency(w.balance, currency)}
                      </span>
                    )}
                  </div>
                </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <WalletFormModal
        open={modalOpen}
        formKey={formKey}
        editing={editing}
        onClose={() => setModalOpen(false)}
      />
    </>
  );
});
