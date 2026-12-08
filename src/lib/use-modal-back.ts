"use client";

import { useEffect, useRef } from "react";

/**
 * Integrates a modal with the browser/mobile hardware Back button.
 * Pushing a history entry on open allows `popstate` (Back) to close the modal
 * instead of navigating to the previous tab/route.
 */
export function useModalBackHandler(open: boolean, onClose: () => void) {
  const onCloseRef = useRef(onClose);
  const pushedRef = useRef(false);
  const closedByPopstateRef = useRef(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;

    closedByPopstateRef.current = false;
    pushedRef.current = true;
    window.history.pushState({ dompetModal: true }, "");

    const handlePopState = () => {
      if (pushedRef.current) {
        pushedRef.current = false;
        closedByPopstateRef.current = true;
        onCloseRef.current();
      }
    };

    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
      if (pushedRef.current && !closedByPopstateRef.current) {
        pushedRef.current = false;
        window.history.back();
      }
    };
  }, [open]);
}
