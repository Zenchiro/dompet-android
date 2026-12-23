"use client";

import { useEffect, useRef } from "react";

interface BackStackEntry {
  id: number;
  getClose: () => () => void;
}

const backStack: BackStackEntry[] = [];
let nextEntryId = 1;
let ignoreNextPopCount = 0;
let listenerAttached = false;

function handleGlobalPopState() {
  if (ignoreNextPopCount > 0) {
    ignoreNextPopCount -= 1;
    return;
  }
  const top = backStack.pop();
  if (top) {
    top.getClose()();
  }
}

function ensurePopStateListener() {
  if (listenerAttached || typeof window === "undefined") return;
  listenerAttached = true;
  window.addEventListener("popstate", handleGlobalPopState);
}

/**
 * Integrates a modal or stacked slide-over screen with the browser/Android Back button
 * using a shared LIFO stack so nested layers close one at a time.
 */
export function useModalBackHandler(open: boolean, onClose: () => void) {
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;

    ensurePopStateListener();

    const id = nextEntryId++;
    backStack.push({ id, getClose: () => onCloseRef.current });
    window.history.pushState({ dompetModal: id }, "");

    return () => {
      const idx = backStack.findIndex((entry) => entry.id === id);
      if (idx !== -1) {
        // Closed via UI (button/backdrop/save) rather than hardware Back:
        // remove from stack and silently pop its dummy history entry.
        backStack.splice(idx, 1);
        ignoreNextPopCount += 1;
        window.history.back();
      }
    };
  }, [open]);
}
