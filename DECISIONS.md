# Dompet — Architecture & Design Decision History

This document records every key product, architecture, and UX decision made from project inception through `v1.16.1`. It serves as a reference for both the project owner and any AI coding agent picking up work on this repository.

---

## ADR-001: Product Scope & Sharing Model
- **Decision:** Personal multi-device sync only (the user's own mobile and desktop devices stay in sync), rather than multi-user household/collaborative workspaces.
- **Why:** Keeps authentication, database schema, and Row Level Security (`auth.uid() = user_id`) simple, private, and fast.
- **Core Modules:** Wallets (Cash, Bank, E-Wallet, Credit Card) + Transfers, Income/Expense Ledger with Custom Categories, Monthly Budgets with alerts, Dashboard Analytics, Configurable Primary Currency, and CSV/JSON Import & Export.

## ADR-002: Platform & Next.js 16 Conventions
- **Decision:** Responsive Web App / Installable PWA built with Next.js 16.5 (`App Router`, `TypeScript`, `Tailwind CSS v4`, `cacheComponents: true`).
- **Key Implementation Rules:**
  - Use [src/proxy.ts](file:///d:/Dompet/src/proxy.ts) (`export async function proxy`) instead of deprecated `middleware.ts`.
  - [next.config.ts](file:///d:/Dompet/next.config.ts) sets `turbopack.root: process.cwd()` (prevents Windows drive-root Watchpack `System Volume Information` issues) and `allowedDevOrigins` (so LAN mobile devices can load dev JS bundles and hydrate React).
  - PWA manifest lives at [src/app/manifest.ts](file:///d:/Dompet/src/app/manifest.ts) with a network-first service worker at [public/sw.js](file:///d:/Dompet/public/sw.js) so installed PWAs automatically pick up new Vercel deployments.
  - Brand icons live at [public/logo.png](file:///d:/Dompet/public/logo.png) and [public/logo.svg](file:///d:/Dompet/public/logo.svg).

## ADR-003: Cloud Backend, Auth & Demo Fallback
- **Decision:** Cloud-backed with **Supabase** (PostgreSQL + Auth + Realtime), with an automatic **Local Demo Mode** (`localStorage`) when Supabase env vars are not configured.
- **Auth:** Email + Password and Magic Link ([src/app/login/page.tsx](file:///d:/Dompet/src/app/login/page.tsx), [src/app/auth/callback/route.ts](file:///d:/Dompet/src/app/auth/callback/route.ts)).
- **Security:** Every table in [supabase/schema.sql](file:///d:/Dompet/supabase/schema.sql) enforces RLS (`auth.uid() = user_id`) and explicit `GRANT` permissions for `authenticated`.

## ADR-004: Atomic Wallet Balances via Postgres Trigger
- **Decision:** `wallets.balance` is maintained atomically in PostgreSQL by `sync_wallet_balance()` ([supabase/schema.sql](file:///d:/Dompet/supabase/schema.sql)) on `INSERT`, `UPDATE`, and `DELETE` (including soft-deletes via `deleted_at`).
- **Why:** Guarantees balances stay accurate regardless of whether mutations come from mobile, desktop, batch CSV/JSON imports, or offline queue flushes.

## ADR-005: Offline-First & Incremental Delta Sync (`v1.10.0` – `v1.15.0`)
- **Decision:** Combine **Stale-While-Revalidate (`localStorage`)**, **Optimistic UI Updates**, **Offline Mutation Queue**, **Incremental Delta Sync**, and **Realtime Payload Merging** in [src/components/finance-provider.tsx](file:///d:/Dompet/src/components/finance-provider.tsx).
- **Details:**
  - **Instant Startup:** Hydrates from `dompet_cloud_cache_v1` in 0ms; cache writes are deferred via `requestIdleCallback` so they never block tap animations.
  - **Delta Sync:** Tracks a `cursor` timestamp and queries `.gt("updated_at", cursor)` on reopen instead of re-downloading all rows.
  - **Soft-Deletes:** `wallets`, `categories`, `transactions`, and `budgets` use `deleted_at` so deletions propagate across devices during delta sync.
  - **Realtime Payload Merging:** `postgres_changes` events merge directly into local state with zero extra queries.
  - **Offline Queue:** Offline adds/edits/deletes queue in `dompet_offline_queue_v1`, display an `Offline (X queued)` badge, and flush automatically when `online` fires.
  - **Pagination Past 1,000 Rows:** Full initial loads paginate with `.range()` in batches of 1,000 to bypass PostgREST's default 1,000-row cap.

## ADR-006: Next.js 16 & React 19 Rendering Invariants
- **Decision:** Satisfy both Next.js 16 `cacheComponents` (no `new Date()` during synchronous client render) and React 19 ESLint (`react-hooks/set-state-in-effect`, `react-hooks/immutability`).
- **Patterns Used:**
  - Initialize client-only dates (`selectedMonth`, `todayDayPct`) and `localStorage` reads inside `requestAnimationFrame` in `useEffect`.
  - Guard Ledger's `filtered` memo (`if (!showAllMonths && !selectedMonth) return []`) so frame 1 never renders 1,000+ rows before `selectedMonth` is set.
  - Window **All Time** Ledger rendering to 100 items with a **Load more** button.

## ADR-007: Mobile-First Navigation & Information Architecture
- **Decision:** Keep mobile navigation minimal and maximize vertical content space ([src/components/app-shell.tsx](file:///d:/Dompet/src/components/app-shell.tsx)).
- **Layout:**
  - **4 Icon-Only Bottom Tabs:** Home/Dashboard (`/`), Ledger (`/transactions`), Wallets (`/wallets`), Budgets (`/budgets`) with full-width (`grid-cols-4`, `w-full py-3`) hit targets and zero dead space.
  - **Dashboard-Only Mobile Top Header:** Shows the `Dompet` logo on the left and icon-only **Sync status** + **Settings gear** (`/settings`) on the right. Hidden on all other tabs.
  - **Categories Inside Wallets:** Category management ([src/app/categories/page.tsx](file:///d:/Dompet/src/app/categories/page.tsx)) is accessed from a compact button in **Wallets** ([src/app/wallets/page.tsx](file:///d:/Dompet/src/app/wallets/page.tsx)), with delete supporting both **Leave as Uncategorized** and **Reassign to another category**.
  - **Unified Floating `+` Button:** Lower-right FAB across Dashboard, Ledger, Wallets, and Budgets.

## ADR-008: Modals, Portals, Animations & Mobile Back Button
- **Decision:** All modals render through [AnimatedModal](file:///d:/Dompet/src/components/animated-modal.tsx) using `createPortal(..., document.body)` and [useModalBackHandler](file:///d:/Dompet/src/lib/use-modal-back.ts).
- **Why:**
  - `createPortal` prevents parent containers from trapping `position: fixed` modals (and `.animate-page` in [src/app/globals.css](file:///d:/Dompet/src/app/globals.css) animates `opacity` only, never `transform`).
  - `useModalBackHandler` pushes a history entry on open so pressing the mobile hardware/gesture **Back** button closes the modal instead of navigating away.
  - Pure-CSS GPU-accelerated keyframes (`transform` + `opacity`, `prefers-reduced-motion` aware) handle slide-up enter and `180ms` slide-down exit.

## ADR-009: Self-Contained Transaction Entry Flow (`v1.16.0` – `v1.16.1`)
- **Decision:** Replace native OS `<input type="date">`, `<select>`, and `<input type="number">` with built-in dark-mode pickers ([src/components/transaction-pickers.tsx](file:///d:/Dompet/src/components/transaction-pickers.tsx)) inside a fixed-height docked [TransactionModal](file:///d:/Dompet/src/components/transaction-modal.tsx) (`h-[100dvh]` on mobile, `sm:h-[680px]` on desktop).
- **Field Order:** `Date → Account` *(→ `To Account` for Transfer)* `→ Category → Amount → Note`.
- **Auto-Advance:** New transactions open directly to `Account → Category (or To Account) → Amount Keypad → Form` with **Note** left unfocused. Edit mode opens directly on the form with Delete (2-tap confirm) and Duplicate.

## ADR-010: Financial UX & Data Safety
- **Net Worth Visibility (`include_in_net_worth`):** Wallets have an outside **Eye / EyeOff** toggle to exclude tracking/receivable accounts from Dashboard Net Worth; cards are tap-to-edit with Archive & Delete inside the modal.
- **Color-Only Ledger Amounts:** Ledger summary cards, daily headers, and rows rely on color alone (emerald/rose/sky) without `+`/`-` prefixes.
- **Budget Pacing:** [Budgets](file:///d:/Dompet/src/app/budgets/page.tsx) displays a **Today** vertical pacing line at `(dayOfMonth / daysInMonth) * 100%` for the active month plus **Remaining** (`left` / `Over`) figures, and tap-to-edit cards.
- **Unified Month Picker:** [MonthPickerBar](file:///d:/Dompet/src/components/month-picker.tsx) (`< Dec 2026 >`) opens a 4×3 Month + `< Year >` modal across Dashboard, Ledger, and Budgets.
- **Safe Reset & Backups:** [Settings](file:///d:/Dompet/src/app/settings/page.tsx) supports CSV/JSON export & import, plus **Reset All Data** (requiring `RESET` confirmation) which automatically downloads a JSON backup and stores a local recovery snapshot (`Restore Last Auto-Backup`).
