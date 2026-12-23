import type { Transaction, TransactionType } from "./types.ts";

export interface NoteSuggestionOptions {
  query: string;
  type: TransactionType;
  categoryId?: string | null;
  limit?: number;
}

/**
 * Returns live Note autocomplete suggestions from past transactions.
 * - Returns [] when query is empty.
 * - Excludes balance-adjustment rows (`exclude_from_stats`) and exact matches.
 * - Ranks prefix matches strictly ahead of substring matches, then prioritizes
 *   same type & category, higher frequency, and most recent usage.
 */
export function suggestNotes(
  transactions: readonly Transaction[],
  { query, type, categoryId, limit = 8 }: NoteSuggestionOptions
): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const stats = new Map<
    string,
    {
      label: string;
      count: number;
      sameContext: boolean;
      latestSort: string;
    }
  >();

  for (const t of transactions) {
    if (t.exclude_from_stats) continue;
    const trimmed = t.note.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (key === q || !key.includes(q)) continue;

    const sortKey = `${t.date}|${t.created_at}`;
    const sameContext =
      t.type === type && (!categoryId || t.category_id === categoryId);
    const existing = stats.get(key);
    if (existing) {
      existing.count += 1;
      if (sameContext) existing.sameContext = true;
      if (sortKey > existing.latestSort) {
        existing.latestSort = sortKey;
        existing.label = trimmed;
      }
    } else {
      stats.set(key, {
        label: trimmed,
        count: 1,
        sameContext,
        latestSort: sortKey,
      });
    }
  }

  return Array.from(stats.entries())
    .sort(([keyA, a], [keyB, b]) => {
      const prefixA = keyA.startsWith(q) ? 1 : 0;
      const prefixB = keyB.startsWith(q) ? 1 : 0;
      if (prefixA !== prefixB) return prefixB - prefixA;
      if (a.sameContext !== b.sameContext) return a.sameContext ? -1 : 1;
      if (a.count !== b.count) return b.count - a.count;
      return b.latestSort.localeCompare(a.latestSort);
    })
    .slice(0, limit)
    .map(([, entry]) => entry.label);
}
