"use client";

import React, { useLayoutEffect, useRef, useState } from "react";

interface CollapsiblePanelProps {
  open: boolean;
  children: React.ReactNode;
  className?: string;
}

/**
 * Spring-animated collapsible wrapper:
 * - Opens by scaling the inner pill up from center while pushing content below down
 *   with a subtle overshoot bounce back up.
 * - Reverses smoothly back to 0px height when closed.
 */
export function CollapsiblePanel({
  open,
  children,
  className = "",
}: CollapsiblePanelProps) {
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [contentHeight, setContentHeight] = useState(0);

  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;

    const measure = () => {
      const next = el.scrollHeight;
      setContentHeight((prev) => (prev === next ? prev : next));
    };

    measure();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [children, open]);

  return (
    <div
      aria-hidden={!open}
      style={{
        height: open ? `${contentHeight}px` : "0px",
        transition: open
          ? "height 420ms cubic-bezier(0.34, 1.45, 0.64, 1)"
          : "height 260ms cubic-bezier(0.4, 0, 0.2, 1)",
      }}
      className={`!mt-0 overflow-hidden motion-reduce:transition-none ${
        open ? "" : "pointer-events-none"
      } ${className}`}
    >
      <div ref={innerRef} className="pt-4 pb-1">
        <div
          style={{
            transformOrigin: "center center",
            transform: open ? "scale(1)" : "scale(0.72)",
            opacity: open ? 1 : 0,
            transition: open
              ? "transform 420ms cubic-bezier(0.34, 1.45, 0.64, 1), opacity 220ms ease-out"
              : "transform 240ms cubic-bezier(0.4, 0, 0.2, 1), opacity 180ms ease-in",
          }}
          className="will-change-transform motion-reduce:transition-none"
        >
          {children}
        </div>
      </div>
    </div>
  );
}
