// Pure, browser-free billing/payday cycle helpers (unit-tested with `node --test`).

/** Sentinel value for "Last day of previous month" (clamps to 28/29/30/31 automatically). */
export const LAST_DAY_OF_MONTH = 31;

export interface CycleRange {
  start: string; // YYYY-MM-DD (inclusive)
  end: string; // YYYY-MM-DD (inclusive)
}

const SHORT_MONTHS = [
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

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function daysInMonth(year: number, month1Based: number): number {
  return new Date(year, month1Based, 0).getDate();
}

function toYmd(year: number, month1Based: number, day: number): string {
  return `${year}-${pad2(month1Based)}-${pad2(day)}`;
}

function prevYearMonth(year: number, month1Based: number): [number, number] {
  return month1Based === 1 ? [year - 1, 12] : [year, month1Based - 1];
}

function nextYearMonth(year: number, month1Based: number): [number, number] {
  return month1Based === 12 ? [year + 1, 1] : [year, month1Based + 1];
}

function shiftDate(year: number, month1Based: number, day: number, deltaDays: number): string {
  const d = new Date(year, month1Based - 1, day + deltaDays);
  return toYmd(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

/** Clamp/validate any persisted `month_start_day` value to 1..28 or 31 (LAST_DAY_OF_MONTH). */
export function normalizeMonthStartDay(startDay?: number): number {
  if (typeof startDay !== "number" || !Number.isFinite(startDay)) return 1;
  const rounded = Math.round(startDay);
  if (rounded >= 29) return LAST_DAY_OF_MONTH;
  if (rounded <= 1) return 1;
  return rounded;
}

/**
 * Compute the inclusive `[start, end]` date range (`YYYY-MM-DD`) for a given `YYYY-MM` cycle.
 *
 * - `1`: standard calendar month (`YYYY-MM-01` .. `YYYY-MM-<last>`)
 * - `2..14`: starts on `<day>` of `YYYY-MM`, ends the day before `<day>` of the next month
 * - `15..28` or `31` (last day of previous month): starts on `min(day, daysInPrevMonth)`
 *   of the previous month, ends the day before `min(day, daysInMonth)` of `YYYY-MM`
 */
export function getCycleRange(ym: string, startDay?: number): CycleRange {
  const year = Number(ym.slice(0, 4));
  const month = Number(ym.slice(5, 7));
  if (!year || !month || month < 1 || month > 12) {
    return { start: `${ym}-01`, end: `${ym}-31` };
  }

  const day = normalizeMonthStartDay(startDay);
  if (day === 1) {
    return {
      start: toYmd(year, month, 1),
      end: toYmd(year, month, daysInMonth(year, month)),
    };
  }

  if (day >= 15) {
    const [pY, pM] = prevYearMonth(year, month);
    const startD = Math.min(day, daysInMonth(pY, pM));
    const nextStartD = Math.min(day, daysInMonth(year, month));
    return {
      start: toYmd(pY, pM, startD),
      end: shiftDate(year, month, nextStartD, -1),
    };
  }

  const [nY, nM] = nextYearMonth(year, month);
  const startD = Math.min(day, daysInMonth(year, month));
  const nextStartD = Math.min(day, daysInMonth(nY, nM));
  return {
    start: toYmd(year, month, startD),
    end: shiftDate(nY, nM, nextStartD, -1),
  };
}

/** Fast ASCII comparison checking whether `dateStr` (`YYYY-MM-DD`) falls within `range`. */
export function isDateInCycle(dateStr: string, range: CycleRange): boolean {
  return dateStr >= range.start && dateStr <= range.end;
}

/** Return the `YYYY-MM` cycle label that contains `now`. */
export function getCurrentCycleMonth(now: Date, startDay?: number): string {
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const today = toYmd(y, m, now.getDate());
  const day = normalizeMonthStartDay(startDay);

  const currYm = `${y}-${pad2(m)}`;
  if (day === 1) return currYm;

  const [nY, nM] = nextYearMonth(y, m);
  const [pY, pM] = prevYearMonth(y, m);
  const candidates = [
    currYm,
    `${nY}-${pad2(nM)}`,
    `${pY}-${pad2(pM)}`,
  ];

  for (const cand of candidates) {
    if (isDateInCycle(today, getCycleRange(cand, day))) {
      return cand;
    }
  }
  return currYm;
}

/** Format a cycle range cleanly for subtitles, e.g. "Nov 30 – Dec 30". */
export function formatCycleRange(range: CycleRange): string {
  const fmt = (ymd: string) => {
    const m = Number(ymd.slice(5, 7));
    const d = Number(ymd.slice(8, 10));
    return `${SHORT_MONTHS[m - 1] ?? ""} ${d}`;
  };
  return `${fmt(range.start)} – ${fmt(range.end)}`;
}

/** Return the 0–100 percentage of how far `now` is through `range` (for Budgets' Today marker). */
export function getCycleDayPct(now: Date, range: CycleRange): number {
  const parseUtc = (ymd: string) =>
    Date.UTC(Number(ymd.slice(0, 4)), Number(ymd.slice(5, 7)) - 1, Number(ymd.slice(8, 10)));
  const startMs = parseUtc(range.start);
  const endMs = parseUtc(range.end);
  const todayMs = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const totalDays = Math.max(1, Math.round((endMs - startMs) / 86_400_000) + 1);
  const elapsedDays = Math.round((todayMs - startMs) / 86_400_000) + 1;
  return Math.min(100, Math.max(0, (elapsedDays / totalDays) * 100));
}
