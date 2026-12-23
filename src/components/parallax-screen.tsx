"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useModalBackHandler } from "@/lib/use-modal-back";

const EXIT_DURATION_MS = 350;

interface ParallaxStackContextValue {
  depth: number;
  increment: () => void;
  decrement: () => void;
}

const ParallaxStackContext = createContext<ParallaxStackContextValue>({
  depth: 0,
  increment: () => {},
  decrement: () => {},
});

export function ParallaxStackProvider({ children }: { children: React.ReactNode }) {
  const [depth, setDepth] = useState(0);

  const increment = useCallback(() => {
    setDepth((d) => d + 1);
  }, []);

  const decrement = useCallback(() => {
    setDepth((d) => Math.max(0, d - 1));
  }, []);

  const value = useMemo(
    () => ({ depth, increment, decrement }),
    [depth, increment, decrement]
  );

  return (
    <ParallaxStackContext.Provider value={value}>
      {children}
    </ParallaxStackContext.Provider>
  );
}

export function useParallaxDepth(): number {
  return useContext(ParallaxStackContext).depth;
}

interface ParallaxScreenProps {
  open: boolean;
  onClose: () => void;
  /** Optional z-index (default 50; use 55 for nested slide-overs like Sub Currencies). */
  zIndex?: number;
  /** When true, shifts this screen -25% left with a subtle dim scrim (for nested pushes). */
  shifted?: boolean;
  /** Additional classes on the scrollable screen container. */
  className?: string;
  children: React.ReactNode;
}

/**
 * Full-screen iOS/Android-style parallax push/pop overlay.
 * Slides in from the right (100% -> 0%) while incrementing ParallaxStackProvider depth
 * so the underlying screen shifts -25% left simultaneously, and reverses cleanly on close.
 */
export function ParallaxScreen({
  open,
  onClose,
  zIndex = 50,
  shifted = false,
  className = "",
  children,
}: ParallaxScreenProps) {
  const { increment, decrement } = useContext(ParallaxStackContext);
  const [rendered, setRendered] = useState(open);
  const [entered, setEntered] = useState(false);
  const [closing, setClosing] = useState(false);
  const screenRef = useRef<HTMLDivElement | null>(null);
  const countedRef = useRef(false);

  useModalBackHandler(open, onClose);

  // Sync global parallax depth with the exact frame the slide starts:
  // increment when `entered` flips true (push), decrement immediately when `open` flips false (pop).
  useEffect(() => {
    if (open && entered && !countedRef.current) {
      countedRef.current = true;
      increment();
    } else if (!open && countedRef.current) {
      countedRef.current = false;
      decrement();
    }
  }, [open, entered, increment, decrement]);

  useEffect(() => {
    return () => {
      if (countedRef.current) {
        countedRef.current = false;
        decrement();
      }
    };
  }, [decrement]);

  // Mount portal immediately at translate3d(100%, 0, 0) on open, or start exit on close
  useEffect(() => {
    if (open) {
      const id = requestAnimationFrame(() => {
        setRendered(true);
        setClosing(false);
        setEntered(false);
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
    }, EXIT_DURATION_MS);

    return () => {
      cancelAnimationFrame(startId);
      window.clearTimeout(timer);
    };
  }, [open, rendered]);

  // Trigger the 100% -> 0% slide-in only AFTER the portal DOM node has mounted and
  // its initial 100% position has been committed by the browser.
  useEffect(() => {
    if (!open || !rendered || entered || closing) return;
    const el = screenRef.current;
    if (el) {
      // Force layout flush so the initial translate3d(100%, 0, 0) is committed before transitioning
      el.getBoundingClientRect();
    }
    const id = requestAnimationFrame(() => {
      setEntered(true);
    });
    return () => cancelAnimationFrame(id);
  }, [open, rendered, entered, closing]);

  if (!rendered || typeof document === "undefined") return null;

  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const transform = closing
    ? "translate3d(calc(100% + 48px), 0, 0)"
    : !entered
    ? "translate3d(100%, 0, 0)"
    : shifted
    ? "translate3d(-25%, 0, 0)"
    : "translate3d(0, 0, 0)";

  const transition = reducedMotion
    ? "none"
    : closing
    ? "transform 340ms cubic-bezier(0.32, 0.72, 0, 1)"
    : "transform 380ms cubic-bezier(0.32, 0.72, 0, 1)";

  return createPortal(
    <div
      ref={screenRef}
      style={{
        zIndex,
        transform,
        transition,
        willChange: "transform",
      }}
      className={`fixed inset-0 bg-canvas text-ink shadow-[-12px_0_32px_rgba(0,0,0,0.22)] ${
        closing ? "pointer-events-none" : ""
      } ${className}`}
    >
      {children}
      {/* Subtle dim scrim when another ParallaxScreen is pushed on top */}
      <div
        aria-hidden="true"
        style={{
          transition: reducedMotion ? "none" : "opacity 360ms ease-out",
        }}
        className={`pointer-events-none fixed inset-0 bg-black/25 ${
          shifted && !closing ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>,
    document.body
  );
}
