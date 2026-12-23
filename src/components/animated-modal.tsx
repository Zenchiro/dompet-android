"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useModalBackHandler } from "@/lib/use-modal-back";

const EXIT_DURATION_MS = 330;
const DISMISS_DISTANCE_PX = 90;
const DISMISS_VELOCITY_PX_MS = 0.55;

interface AnimatedModalProps {
  open: boolean;
  onClose: () => void;
  panelClassName?: string;
  backdropClassName?: string;
  swipeToDismiss?: boolean;
  children: React.ReactNode;
}

export function AnimatedModal({
  open,
  onClose,
  panelClassName = "w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-surface border border-line p-6 shadow-2xl",
  backdropClassName = "bg-[var(--backdrop)]",
  swipeToDismiss = true,
  children,
}: AnimatedModalProps) {
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);
  const [entered, setEntered] = useState(false);
  const [isMobileSheet, setIsMobileSheet] = useState(false);
  const [dismissedByDrag, setDismissedByDrag] = useState(false);

  const sheetRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  const closingRef = useRef(closing);
  const dragYRef = useRef(0);
  const touchStartRef = useRef<{ x: number; y: number; t: number; locked: boolean } | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    closingRef.current = closing;
  }, [closing]);

  useModalBackHandler(open, onClose);

  // Mount portal off-screen on open, or start exit animation on close
  useEffect(() => {
    if (open) {
      const id = requestAnimationFrame(() => {
        const mobile =
          swipeToDismiss &&
          typeof window !== "undefined" &&
          window.matchMedia("(max-width: 639px)").matches;
        setIsMobileSheet(mobile);
        setRendered(true);
        setClosing(false);
        setEntered(false);
        setDismissedByDrag(false);
        dragYRef.current = 0;
      });
      return () => cancelAnimationFrame(id);
    }

    if (!rendered) return;
    const startId = requestAnimationFrame(() => {
      setClosing(true);
    });
    const timer = window.setTimeout(() => {
      setRendered(false);
      setClosing(false);
      setEntered(false);
      setDismissedByDrag(false);
      dragYRef.current = 0;
    }, EXIT_DURATION_MS);

    return () => {
      cancelAnimationFrame(startId);
      window.clearTimeout(timer);
    };
  }, [open, rendered, swipeToDismiss]);

  // Trigger the spring slide-up only AFTER the portal DOM node has mounted and
  // its initial translate3d(0, 100%, 0) position is committed by the browser.
  useEffect(() => {
    if (!open || !rendered || entered || closing) return;
    const sheet = sheetRef.current;
    if (sheet) {
      sheet.getBoundingClientRect();
    }
    const id = requestAnimationFrame(() => {
      setEntered(true);
    });
    return () => cancelAnimationFrame(id);
  }, [open, rendered, entered, closing]);

  // Native non-passive touch listeners so vertical page/content scroll locks during downward drag
  useEffect(() => {
    const panel = panelRef.current;
    const sheet = sheetRef.current;
    if (!rendered || !isMobileSheet || !panel || !sheet) return;

    function onTouchStart(e: TouchEvent) {
      if (closingRef.current || e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest("input, textarea, select")) return;
      if (panel && panel.scrollTop > 0) return;

      const touch = e.touches[0];
      dragYRef.current = 0;
      touchStartRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        t: Date.now(),
        locked: false,
      };
    }

    function onTouchMove(e: TouchEvent) {
      const start = touchStartRef.current;
      if (!start || closingRef.current || e.touches.length !== 1 || !sheet) return;

      const touch = e.touches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;

      if (!start.locked) {
        if (dy < 0 || Math.abs(dx) > dy) {
          if (Math.abs(dx) > 8 || dy < -8) {
            touchStartRef.current = null;
          }
          return;
        }
        if (dy < 8) return;
        start.locked = true;
        sheet.style.transition = "none";
      }

      e.preventDefault();
      const clamped = Math.max(0, dy);
      dragYRef.current = clamped;
      sheet.style.transform = `translate3d(0, ${clamped}px, 0)`;
    }

    function onTouchEnd() {
      const start = touchStartRef.current;
      touchStartRef.current = null;
      if (!start || !start.locked || !sheet) return;

      const elapsed = Math.max(1, Date.now() - start.t);
      const velocity = dragYRef.current / elapsed;

      if (dragYRef.current >= DISMISS_DISTANCE_PX || velocity >= DISMISS_VELOCITY_PX_MS) {
        setDismissedByDrag(true);
        sheet.style.transition = "transform 240ms cubic-bezier(0.32, 0.72, 0, 1)";
        sheet.style.transform = "translate3d(0, 100%, 0)";
        onCloseRef.current();
      } else {
        sheet.style.transition = "transform 300ms cubic-bezier(0.22, 1.08, 0.36, 1)";
        sheet.style.transform = "translate3d(0, 0, 0)";
        dragYRef.current = 0;
      }
    }

    panel.addEventListener("touchstart", onTouchStart, { passive: true });
    panel.addEventListener("touchmove", onTouchMove, { passive: false });
    panel.addEventListener("touchend", onTouchEnd, { passive: true });
    panel.addEventListener("touchcancel", onTouchEnd, { passive: true });

    return () => {
      panel.removeEventListener("touchstart", onTouchStart);
      panel.removeEventListener("touchmove", onTouchMove);
      panel.removeEventListener("touchend", onTouchEnd);
      panel.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [rendered, isMobileSheet]);

  if (!rendered || typeof document === "undefined") return null;

  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const mobileSheetStyle: React.CSSProperties | undefined = isMobileSheet
    ? {
        transform:
          closing || !entered ? "translate3d(0, 100%, 0)" : "translate3d(0, 0, 0)",
        transition: reducedMotion
          ? "none"
          : closing
          ? dismissedByDrag
            ? "transform 240ms cubic-bezier(0.32, 0.72, 0, 1)"
            : "transform 320ms cubic-bezier(0.36, -0.22, 0.66, 0)"
          : "transform 380ms cubic-bezier(0.22, 1.12, 0.36, 1)",
        willChange: "transform",
      }
    : undefined;

  const panelAnimClass = isMobileSheet
    ? ""
    : closing
    ? "animate-sheet-out"
    : "animate-sheet";

  return createPortal(
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !closing) {
          onClose();
        }
      }}
      className={`fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 ${backdropClassName} ${
        closing ? "animate-backdrop-out pointer-events-none" : "animate-backdrop"
      }`}
    >
      <div
        ref={sheetRef}
        style={mobileSheetStyle}
        className="relative w-full sm:contents"
      >
        <div
          ref={panelRef}
          className={`${panelClassName} ${panelAnimClass}`}
        >
          {swipeToDismiss && (
            <div className="flex justify-center -mt-2 mb-3 sm:hidden" aria-hidden="true">
              <span className="h-1 w-10 rounded-full bg-[var(--drag-handle)]" />
            </div>
          )}
          {children}
        </div>
        {/* Seamless bottom skirt so upward spring overshoot/anticipation never reveals a bottom gap */}
        {isMobileSheet && (
          <div
            aria-hidden="true"
            className="sm:hidden pointer-events-none absolute inset-x-0 top-full h-16 bg-surface"
          />
        )}
      </div>
    </div>,
    document.body
  );
}
