"use client";

import React from "react";
import { formatCurrency } from "@/lib/currency";
import type { CurrencyCode } from "@/lib/types";

export interface MonthlyPoint {
  month: string; // YYYY-MM
  label: string;
  income: number;
  expense: number;
}

export function CashflowBarChart({
  data,
  currency,
}: {
  data: MonthlyPoint[];
  currency: CurrencyCode;
}) {
  const maxVal = Math.max(
    1,
    ...data.flatMap((d) => [d.income, d.expense])
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end gap-4 text-xs text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
          Income
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-rose-400" />
          Expense
        </span>
      </div>

      <div className="grid grid-cols-6 gap-2 sm:gap-4 items-end h-44 pt-4">
        {data.map((d) => {
          const incPct = Math.round((d.income / maxVal) * 100);
          const expPct = Math.round((d.expense / maxVal) * 100);
          return (
            <div
              key={d.month}
              className="group flex flex-col items-center h-full justify-end gap-2"
            >
              <div className="relative flex items-end justify-center gap-1.5 w-full h-32">
                {/* Tooltip on hover */}
                <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-11 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap rounded-lg bg-slate-900 border border-slate-700 px-2 py-1 text-[10px] shadow-xl">
                  <div className="text-emerald-400">
                    +{formatCurrency(d.income, currency, true)}
                  </div>
                  <div className="text-rose-400">
                    -{formatCurrency(d.expense, currency, true)}
                  </div>
                </div>

                <div
                  style={{ height: `${Math.max(incPct, d.income > 0 ? 6 : 2)}%` }}
                  className="w-3 sm:w-4 rounded-t-md bg-emerald-400/90 group-hover:bg-emerald-300 transition-all duration-500 ease-out"
                />
                <div
                  style={{ height: `${Math.max(expPct, d.expense > 0 ? 6 : 2)}%` }}
                  className="w-3 sm:w-4 rounded-t-md bg-rose-400/90 group-hover:bg-rose-300 transition-all duration-500 ease-out"
                />
              </div>
              <span className="text-[11px] font-medium text-slate-400">{d.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface CategorySlice {
  id: string;
  name: string;
  color: string;
  amount: number;
  percent: number;
}

export function CategoryDonutChart({
  slices,
  total,
  currency,
  onSelectCategory,
}: {
  slices: CategorySlice[];
  total: number;
  currency: CurrencyCode;
  onSelectCategory?: (categoryId: string) => void;
}) {
  if (slices.length === 0 || total <= 0) {
    return (
      <div className="h-44 flex items-center justify-center text-xs text-slate-500">
        No expense data for this month yet.
      </div>
    );
  }

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const segments = slices.reduce<
    Array<CategorySlice & { dash: number; offset: number }>
  >((acc, s) => {
    const prevOffset =
      acc.length > 0 ? acc[acc.length - 1].offset + acc[acc.length - 1].dash : 0;
    const dash = (s.amount / total) * circumference;
    acc.push({ ...s, dash, offset: prevOffset });
    return acc;
  }, []);

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="transparent"
            stroke="#1e293b"
            strokeWidth="16"
          />
          {segments.map((s) => (
            <circle
              key={s.id}
              cx="70"
              cy="70"
              r={radius}
              fill="transparent"
              stroke={s.color}
              strokeWidth="16"
              strokeDasharray={`${s.dash} ${circumference - s.dash}`}
              strokeDashoffset={-s.offset}
              strokeLinecap="butt"
              onClick={() => onSelectCategory?.(s.id)}
              className={onSelectCategory ? "cursor-pointer hover:opacity-80 transition-opacity" : ""}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2">
          <span className="text-[10px] uppercase tracking-wider text-slate-400">
            Spent
          </span>
          <span className="text-xs font-bold text-white truncate max-w-full">
            {formatCurrency(total, currency, true)}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-1.5 max-h-40 overflow-y-auto pr-1">
        {slices.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => onSelectCategory?.(s.id)}
            className={`w-full flex items-center justify-between text-xs gap-2 rounded-lg px-1.5 py-1 text-left transition ${
              onSelectCategory ? "hover:bg-slate-800/50 active:scale-[0.98] cursor-pointer" : "cursor-default"
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: s.color }}
              />
              <span className="text-slate-300 truncate">{s.name}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-slate-400 font-mono">{s.percent}%</span>
              <span className="text-white font-medium tabular-nums">
                {formatCurrency(s.amount, currency, true)}
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
