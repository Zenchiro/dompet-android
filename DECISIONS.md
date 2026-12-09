# Dompet — Architecture & Design Decision History

This document records every key product, architecture, and UX decision made from project inception through `v1.16.1`. It serves as a reference for both the project owner and any AI coding agent picking up work on this repository.

---

## ADR-001: Product Scope & Sharing Model *(Superseded by ADR-011)*
- **Status:** Superseded in `v2.0.0`. Dompet is now a **standalone, offline-first Android app** with local device storage and manual JSON/CSV backup & restore (no cloud sync).
- **Original Decision:** Personal multi-device sync only (the user's own mobile and desktop devices stay in sync), rather than multi-user household/collaborative workspaces.
- **Core Modules (retained):** Wallets (Cash, Bank, E-Wallet, Credit Card) + Transfers, Income/Expense Ledger with Custom Categories, Monthly Budgets with alerts, Dashboard Analytics, Configurable Primary Currency, and CSV/JSON Import & Export.

## ADR-002: Platform & Next.js 16 Conventions *(Updated for v2.0.0)*
- **Decision:** Static-exported Next.js 16.5 (`App Router`, `TypeScript`, `Tailwind CSS v4`, `output: "export"`, `trailingSlash: true`, `images: { unoptimized: true }`) packaged into an Android APK via **Capacitor 9** (`com.dompet.app`).
- **Key Implementation Rules:**
  - [next.config.ts](file:///d:/Project/DompetApp/next.config.ts) disables `cacheComponents` and `partialPrefetching` (not supported with `output: "export"`) while keeping `turbopack.root: process.cwd()` and `allowedDevOrigins` for local browser development (`npm.cmd run dev`).
  - PWA manifest, service worker, `src/proxy.ts`, and Vercel deployment scaffolding were removed in `v2.0.0`.
  - Brand icons & splash screens are generated from [public/logo.png](file:///d:/Project/DompetApp/public/logo.png) into `android/app/src/main/res/` via `@capacitor/assets`.

## ADR-003: Cloud Backend, Auth & Demo Fallback *(Superseded by ADR-012)*
- **Status:** Superseded in `v2.0.0`. Supabase Auth, PostgreSQL, `/login`, `/auth/callback`, and `supabase/schema.sql` were removed.

## ADR-004: Atomic Wallet Balances via Postgres Trigger *(Superseded by ADR-013)*
- **Status:** Superseded in `v2.0.0`. Replaced by pure in-memory derived wallet balances (`opening_balance + Σ(transactions)`).

## ADR-005: Offline-First & Incremental Delta Sync *(Superseded by ADR-012 & ADR-014)*
- **Status:** Superseded in `v2.0.0`. Replaced by direct IndexedDB (Dexie) per-record persistence and manual file-based JSON backup/restore.

## ADR-006: Next.js 16 & React 19 Rendering Invariants *(Updated for v2.0.0)*
- **Decision:** Keep the `requestAnimationFrame` initialization pattern for client-only dates (`selectedMonth`, `todayDayPct`) and IndexedDB hydration, plus guarded memos (`if (!showAllMonths && !selectedMonth) return []`) and 100-item **Load more** windowing, so React 19 ESLint (`react-hooks/set-state-in-effect`, `react-hooks/immutability`) remains clean even after `cacheComponents` was disabled for static export.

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
- **Safe Reset & Backups:** [Settings](file:///d:/Project/DompetApp/src/app/settings/page.tsx) supports CSV/JSON export & import, plus **Reset All Data** (requiring `RESET` confirmation) which automatically saves a JSON backup and stores a local recovery snapshot (`Restore Last Auto-Backup`).

---

## ADR-011: Offline Android APK via Capacitor (`v2.0.0`)
- **Decision:** Package the existing Next.js + Tailwind UI into an Android APK (`com.dompet.app`) using **Capacitor 9** serving a static export (`out/`), keeping 100% UI/UX parity while removing all cloud/auth/sync UI (`syncBadge`, `syncIconBadge`, `Sign Out`, and Settings' `Multi-Device Sync` card).
- **Why:** Reuses the entire React/Tailwind codebase and custom pickers with zero UI rewrite.

## ADR-012: Per-Record IndexedDB Persistence via Dexie (`v2.0.0`)
- **Decision:** Store `wallets`, `categories`, `transactions`, `budgets`, and `meta` (`settings`, `lastResetBackup`) in IndexedDB using **Dexie** ([src/lib/db.ts](file:///d:/Project/DompetApp/src/lib/db.ts)), loading into memory once on startup and persisting only changed rows per mutation.
- **First Launch:** Seeds default categories plus `Cash` and `Main Bank` wallets at `0` balance ([src/lib/backup.ts](file:///d:/Project/DompetApp/src/lib/backup.ts)).
- **Why:** Eliminates `localStorage` 5–10 MB limits and full-blob rewrites while working identically in browser dev and Android WebView.

## ADR-013: Derived Wallet Balances & Currency-Aware Rounding (`v2.0.0`)
- **Decision:** Store `opening_balance` on each `WalletRecord` and compute `balance = roundMoney(opening_balance + Σ(transactions), currency)` in memory via `computeBalances()` ([src/lib/finance-math.ts](file:///d:/Project/DompetApp/src/lib/finance-math.ts)). Editing a wallet's balance adjusts `opening_balance` via `openingBalanceForTarget()` without touching transactions.
- **Why:** Guarantees balances can never drift across imports, restores, or edits, and avoids floating-point drift (`0.1 + 0.2`) using currency decimals (`0` for `IDR`/`JPY`, `2` for others).

## ADR-014: Local Backup Format v2 & Replace-All Restore (`v2.0.0`)
- **Decision:** Export JSON (`format: 2`) and CSV files via [src/lib/native-files.ts](file:///d:/Project/DompetApp/src/lib/native-files.ts), writing to `Documents/Dompet/` and opening the Android Share Sheet (`@capacitor/filesystem` + `@capacitor/share`, with browser download fallback in dev). JSON restore validates the backup (supporting both `format: 2` and legacy v1 exports), saves a silent pre-restore safety snapshot, and replaces all data atomically.

## ADR-015: Android Hardware Back Button & Status Bar (`v2.0.0`)
- **Decision:** Mount [NativeBridge](file:///d:/Project/DompetApp/src/components/native-bridge.tsx) inside `FinanceProvider` to style the dark status bar (`#090d16`) and forward `@capacitor/app` `backButton` events through `window.history.back()` when `canGoBack` is true (closing modals pushed by `useModalBackHandler` first), or `App.exitApp()` at root.
