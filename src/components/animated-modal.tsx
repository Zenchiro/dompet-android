"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useModalBackHandler } from "@/lib/use-modal-back";

const EXIT_DURATION_MS = 180;

interface AnimatedModalProps {
  open: boolean;
  onClose: () => void;
  panelClassName?: string;
  backdropClassName?: string;
  children: React.ReactNode;
}

export function AnimatedModal({
  open,
  onClose,
  panelClassName = "w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[#0f1624] border border-slate-800 p-6 shadow-2xl",
  backdropClassName = "bg-black/70",
  children,
}: AnimatedModalProps) {
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);

  useModalBackHandler(open, onClose);

  useEffect(() => {
    if (open) {
      const id = requestAnimationFrame(() => {
        setRendered(true);
        setClosing(false);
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
    }, EXIT_DURATION_MS);

    return () => {
      cancelAnimationFrame(startId);
      window.clearTimeout(timer);
    };
  }, [open, rendered]);

  if (!rendered || typeof document === "undefined") return null;

  return createPortal(
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !closing) {
          onClose();
        }
      }}
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center backdrop-blur-sm p-0 sm:p-4 ${backdropClassName} ${
        closing ? "animate-backdrop-out pointer-events-none" : "animate-backdrop"
      }`}
    >
      <div
        className={`${panelClassName} ${
          closing ? "animate-sheet-out" : "animate-sheet"
        }`}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}
