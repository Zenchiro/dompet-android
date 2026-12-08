"use client";

import React, { useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { AnimatedModal } from "./animated-modal";

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

interface MonthPickerBarProps {
  value: string; // YYYY-MM
  onChange: (nextMonth: string) => void;
  rightSlot?: React.ReactNode;
  className?: string;
}

export function MonthPickerBar({
  value,
  onChange,
  rightSlot,
  className = "",
}: MonthPickerBarProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [modalYear, setModalYear] = useState(2026);

  const selectedYear = value ? Number(value.slice(0, 4)) : 2026;
  const selectedMonthNum = value ? Number(value.slice(5, 7)) : 1;

  const displayLabel = value
    ? `${MONTHS_SHORT[selectedMonthNum - 1] ?? "Jan"} ${selectedYear}`
    : "Select Month";

  function shiftMonth(delta: number) {
    if (!value) return;
    const d = new Date(selectedYear, selectedMonthNum - 1 + delta, 1);
    onChange(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
    );
  }

  function openModal() {
    setModalYear(selectedYear || new Date().getFullYear());
    setPickerOpen(true);
  }

  function jumpThisMonth() {
    const now = new Date();
    onChange(
      `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
    );
    setPickerOpen(false);
  }

  function pickMonth(monthIdx: number) {
    onChange(`${modalYear}-${String(monthIdx + 1).padStart(2, "0")}`);
    setPickerOpen(false);
  }

  return (
    <>
      <div
        className={`rounded-2xl bg-[#0f1624] border border-slate-800/80 px-3 py-2 flex items-center justify-between gap-2 ${className}`}
      >
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="rounded-xl p-2 text-slate-300 hover:text-white hover:bg-slate-800 active:scale-95 transition cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={openModal}
            className="rounded-xl px-3 py-1.5 text-sm font-semibold text-white hover:bg-slate-800/80 active:scale-95 transition cursor-pointer whitespace-nowrap"
          >
            {displayLabel}
          </button>

          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="rounded-xl p-2 text-slate-300 hover:text-white hover:bg-slate-800 active:scale-95 transition cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {rightSlot && <div className="flex items-center gap-2 shrink-0">{rightSlot}</div>}
      </div>

      <AnimatedModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        panelClassName="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-[#0f1624] border border-slate-800 overflow-hidden shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#131c2e] border-b border-slate-800">
          <span className="text-sm font-semibold text-white">Date</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={jumpThisMonth}
              className="text-xs font-semibold tracking-wide text-emerald-400 hover:text-emerald-300 uppercase cursor-pointer"
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              aria-label="Close date picker"
              className="rounded-lg p-1 text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between px-2">
            <button
              type="button"
              onClick={() => setModalYear((y) => y - 1)}
              aria-label="Previous year"
              className="rounded-xl p-2 text-slate-300 hover:text-white hover:bg-slate-800 active:scale-95 transition cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-base font-bold text-white tabular-nums">
              {modalYear}
            </span>
            <button
              type="button"
              onClick={() => setModalYear((y) => y + 1)}
              aria-label="Next year"
              className="rounded-xl p-2 text-slate-300 hover:text-white hover:bg-slate-800 active:scale-95 transition cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {MONTHS_SHORT.map((m, idx) => {
              const isSelected =
                modalYear === selectedYear && idx + 1 === selectedMonthNum;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => pickMonth(idx)}
                  className={`rounded-xl py-2.5 text-xs font-semibold uppercase tracking-wide transition active:scale-95 cursor-pointer ${
                    isSelected
                      ? "bg-emerald-500/20 border border-emerald-500/45 text-emerald-300"
                      : "bg-[#090d16] border border-slate-800/80 text-slate-300 hover:text-white hover:border-slate-700"
                  }`}
                >
                  {m}
                </button>
              );
            })}
          </div>
        </div>
      </AnimatedModal>
    </>
  );
}
