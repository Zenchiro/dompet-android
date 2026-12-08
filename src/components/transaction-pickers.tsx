"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Delete, Plus, X } from "lucide-react";
import { formatCurrency, getCurrencyMeta } from "@/lib/currency";
import type { CategoryType, CurrencyCode } from "@/lib/types";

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

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export function DatePickerSheet({
  value,
  onSelect,
  onClose,
}: {
  value: string; // YYYY-MM-DD
  onSelect: (dateStr: string) => void;
  onClose: () => void;
}) {
  const initialYear = value ? Number(value.slice(0, 4)) : new Date().getFullYear();
  const initialMonth = value ? Number(value.slice(5, 7)) - 1 : new Date().getMonth();

  const [viewYear, setViewYear] = useState(initialYear);
  const [viewMonth, setViewMonth] = useState(initialMonth);

  const todayStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
  }, []);

  const cells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const result: Array<{ day: number | null; dateStr: string }> = [];
    for (let i = 0; i < firstDay; i++) {
      result.push({ day: null, dateStr: `empty-${i}` });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const ds = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(
        d
      ).padStart(2, "0")}`;
      result.push({ day: d, dateStr: ds });
    }
    return result;
  }, [viewYear, viewMonth]);

  function shiftMonth(delta: number) {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  }

  return (
    <div className="space-y-4 animate-panel">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-white">Select Date</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSelect(todayStr)}
            className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 uppercase tracking-wide cursor-pointer"
          >
            Today
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between px-1">
        <button
          type="button"
          onClick={() => shiftMonth(-1)}
          aria-label="Previous month"
          className="rounded-xl p-2 text-slate-300 hover:text-white hover:bg-slate-800 active:scale-95 transition cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-sm font-bold text-white">
          {MONTHS_SHORT[viewMonth]} {viewYear}
        </span>
        <button
          type="button"
          onClick={() => shiftMonth(1)}
          aria-label="Next month"
          className="rounded-xl p-2 text-slate-300 hover:text-white hover:bg-slate-800 active:scale-95 transition cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((w) => (
          <span key={w} className="text-[11px] font-medium text-slate-500 py-1">
            {w}
          </span>
        ))}
        {cells.map((c) => {
          if (c.day === null) {
            return <span key={c.dateStr} />;
          }
          const isSelected = c.dateStr === value;
          const isToday = c.dateStr === todayStr;
          return (
            <button
              key={c.dateStr}
              type="button"
              onClick={() => onSelect(c.dateStr)}
              className={`rounded-xl py-2 text-xs font-semibold tabular-nums transition active:scale-95 cursor-pointer ${
                isSelected
                  ? "bg-emerald-500 text-slate-950 font-bold"
                  : isToday
                  ? "bg-emerald-500/15 border border-emerald-500/40 text-emerald-300"
                  : "text-slate-200 hover:bg-slate-800"
              }`}
            >
              {c.day}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export interface PickerOption {
  id: string;
  label: string;
  color: string;
  sublabel?: string;
}

export function OptionPickerSheet({
  title,
  options,
  selectedId,
  onSelect,
  onClose,
  allowCreateCategory,
  onCreateCategory,
}: {
  title: string;
  options: PickerOption[];
  selectedId: string;
  onSelect: (id: string) => void;
  onClose: () => void;
  allowCreateCategory?: CategoryType;
  onCreateCategory?: (name: string) => Promise<void>;
}) {
  const [newOpen, setNewOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || !onCreateCategory) return;
    setCreating(true);
    try {
      await onCreateCategory(newName.trim());
      setNewName("");
      setNewOpen(false);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-3 animate-panel">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-white">{title}</span>
        <div className="flex items-center gap-2">
          {allowCreateCategory && onCreateCategory && (
            <button
              type="button"
              onClick={() => setNewOpen((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              New
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {newOpen && (
        <form onSubmit={handleCreate} className="flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New category name..."
            className="flex-1 rounded-xl bg-[#090d16] border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={creating}
            className="rounded-xl bg-emerald-500 text-slate-950 font-semibold px-3 py-2 text-xs cursor-pointer disabled:opacity-50"
          >
            {creating ? "..." : "Add"}
          </button>
        </form>
      )}

      <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-0.5">
        {options.map((opt) => {
          const active = opt.id === selectedId;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelect(opt.id)}
              className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left border transition active:scale-95 cursor-pointer ${
                active
                  ? "bg-emerald-500/20 border-emerald-500/45 text-white"
                  : "bg-[#090d16] border-slate-800/90 text-slate-200 hover:border-slate-700"
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: opt.color }}
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold truncate">{opt.label}</p>
                {opt.sublabel && (
                  <p className="text-[10px] text-slate-400 font-mono truncate">
                    {opt.sublabel}
                  </p>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function AmountKeypadSheet({
  value,
  currency,
  onChange,
  onDone,
  onClose,
}: {
  value: string;
  currency: CurrencyCode;
  onChange: (next: string) => void;
  onDone: () => void;
  onClose: () => void;
}) {
  const meta = getCurrencyMeta(currency);

  const pressKey = React.useCallback(
    (key: string) => {
      if (key === "C") {
        onChange("");
        return;
      }
      if (key === "BACK") {
        onChange(value.slice(0, -1));
        return;
      }
      if (key === ".") {
        if (value.includes(".")) return;
        onChange(value === "" ? "0." : `${value}.`);
        return;
      }
      if (value === "0") {
        onChange(key);
        return;
      }
      if (value.length >= 14) return;
      onChange(`${value}${key}`);
    },
    [value, onChange]
  );

  // Allow desktop physical keyboard input while keypad is open
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        pressKey(e.key);
      } else if (e.key === ".") {
        e.preventDefault();
        pressKey(".");
      } else if (e.key === "Backspace") {
        e.preventDefault();
        pressKey("BACK");
      } else if (e.key === "Enter") {
        e.preventDefault();
        onDone();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pressKey, onDone]);

  const numericPreview = Number(value);
  const formattedPreview =
    value && Number.isFinite(numericPreview)
      ? formatCurrency(numericPreview, currency)
      : `${meta.symbol} 0`;

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "BACK"];

  return (
    <div className="space-y-3 animate-panel">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-white">
          Amount ({meta.code})
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="rounded-2xl bg-[#090d16] border border-slate-800 px-4 py-3 text-right">
        <p className="text-xs text-slate-500 font-mono truncate">
          {value || "0"}
        </p>
        <p className="text-2xl font-bold text-white font-mono tabular-nums truncate">
          {formattedPreview}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {keys.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => pressKey(k)}
            className="rounded-xl bg-[#090d16] hover:bg-slate-800 border border-slate-800/90 py-3 text-base font-semibold text-white flex items-center justify-center transition active:scale-95 cursor-pointer"
          >
            {k === "BACK" ? <Delete className="h-5 w-5 text-slate-300" /> : k}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2 pt-1">
        <button
          type="button"
          onClick={() => pressKey("C")}
          className="rounded-xl bg-slate-800/80 hover:bg-slate-800 py-3 text-sm font-semibold text-slate-300 transition active:scale-95 cursor-pointer"
        >
          Clear
        </button>
        <button
          type="button"
          onClick={onDone}
          className="col-span-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 py-3 text-sm font-semibold text-slate-950 transition active:scale-95 cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
}
