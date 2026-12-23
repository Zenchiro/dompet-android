# Dompet — Architecture & Design Decision History

This document records every key product, architecture, and UX decision made for Dompet. It serves as a reference for both the project owner and any AI coding agent picking up work on this repository.

---

## ADR-001: Product Scope & Sharing Model *(Superseded by ADR-011)*
- **Status:** Superseded in `v2.0.0`. Dompet is now a **standalone, offline-first Android app** with local device storage and manual JSON/CSV backup & restore (no cloud sync).
- **Original Decision:** Personal multi-device sync only, rather than multi-user household/collaborative workspaces.
- **Core Modules (retained & extended):** Wallets (Cash, Bank, E-Wallet, Credit Card, Investment) + Transfers, Income/Expense Ledger with Custom Categories & Icons, Monthly Budgets (default templates + Overall Cap), Dashboard Analytics, Global Payday Cycle, Configurable Primary + Sub Currencies, and CSV/JSON Import & Export.

## ADR-002: Platform & Next.js 16 Conventions *(Updated for v2.0.0)*
- **Decision:** Static-exported Next.js 16.5 (`App Router`, `TypeScript`, `Tailwind CSS v4`, `output: "export"`, `trailingSlash: true`, `images: { unoptimized: true }`) packaged into an Android APK via **Capacitor 9** (`com.dompet.app`).
- **Key Implementation Rules:**
  - [next.config.ts](file:///d:/Project/DompetApp/next.config.ts) disables `cacheComponents` and `partialPrefetching` (not supported with `output: "export"`) while keeping `turbopack.root: process.cwd()` for local browser development (`npm.cmd run dev`).
  - PWA manifest, service worker, `src/proxy.ts`, and Vercel deployment scaffolding were removed in `v2.0.0`.
  - Brand icons & splash screens live in `android/app/src/main/res/` (generated from [public/logo.png](file:///d:/Project/DompetApp/public/logo.png)).

## ADR-003: Cloud Backend, Auth & Demo Fallback *(Superseded by ADR-012)*
- **Status:** Superseded in `v2.0.0`. Supabase Auth, PostgreSQL, `/login`, `/auth/callback`, and `supabase/schema.sql` were removed.

## ADR-004: Atomic Wallet Balances via Postgres Trigger *(Superseded by ADR-013)*
- **Status:** Superseded in `v2.0.0`. Replaced by pure in-memory derived wallet balances (`opening_balance + Σ(transactions)`).

## ADR-005: Offline-First & Incremental Delta Sync *(Superseded by ADR-012 & ADR-014)*
- **Status:** Superseded in `v2.0.0`. Replaced by direct IndexedDB (Dexie) per-record persistence and manual file-based JSON backup/restore.

## ADR-006: Next.js 16 & React 19 Rendering Invariants *(Updated for v2.1.1)*
- **Decision:** Use lazy `useState(() => ...)` initialization for client-side billing cycle months (`selectedMonth`, `defaultMonth`, `todayDayPct`) so tabs render populated on frame 1, keep `requestAnimationFrame` for IndexedDB hydration and post-mount portal layout flushes, use `React.createElement` for dynamic Lucide icon components (satisfying React Compiler's `react-hooks/static-components` rule), and keep guarded memos + paginated **Load more** windowing in Ledger.

## ADR-007: Mobile-First Navigation & Information Architecture *(Updated for v2.1.1)*
- **Decision:** Keep mobile navigation minimal and maximize vertical content space via [MainTabsPager](file:///d:/Project/DompetApp/src/components/main-tabs-pager.tsx) (with [AppShell](file:///d:/Project/DompetApp/src/components/app-shell.tsx) as desktop/direct-route fallback).
- **Layout:**
  - **4 Icon-Only Floating Bottom Tabs:** Home/Dashboard (`/`), Ledger (`/transactions`), Wallets (`/wallets`), Budgets (`/budgets`) inside a floating capsule dock with a gliding pastel pill and spring icon pop.
  - **No Redundant Mobile Top Bar:** Dashboard places the **Settings** gear right next to the **Calendar** icon in the page header instead of a separate `Dompet` logo bar.
  - **Categories Inside Wallets:** Category management ([CategoriesView](file:///d:/Project/DompetApp/src/components/views/categories-view.tsx)) opens as a parallax slide-over from the icon-only Tag button in [WalletsTab](file:///d:/Project/DompetApp/src/components/tabs/wallets-tab.tsx), supporting both **Leave as Uncategorized** and **Reassign to another category** on delete.
  - **Unified Floating `+` Button:** Lower-right FAB across Dashboard, Ledger, Wallets (turns into `✓` in reorder mode), and Budgets.

## ADR-008: Modals, Portals, Animations & Mobile Back Button *(Updated for v2.1.1)*
- **Decision:** Bottom-sheet modals render through [AnimatedModal](file:///d:/Project/DompetApp/src/components/animated-modal.tsx) (`z-[60]`), full-screen overlays render through [ParallaxScreen](file:///d:/Project/DompetApp/src/components/parallax-screen.tsx) (`z-50` / `z-[55]` nested), and both register on the shared LIFO stack in [useModalBackHandler](file:///d:/Project/DompetApp/src/lib/use-modal-back.ts).
- **Why:**
  - `createPortal(..., document.body)` prevents parent transforms from trapping `position: fixed` overlays.
  - Shared LIFO `backStack` guarantees pressing the Android Back button closes only the topmost overlay (e.g., Sub Currencies → Settings → Dashboard).
  - `AnimatedModal` uses a soft spring overshoot on open (`380ms`), subtle upward anticipation on tap/Back close (`320ms`), clean straight-down glide on manual finger swipe-down (`240ms`), a hidden bottom skirt to prevent gaps during overshoot, and no `backdrop-blur-sm` for smooth WebView GPU performance.

## ADR-009: Self-Contained Transaction Entry Flow (`v1.16.0` – `v2.1.1`)
- **Decision:** Replace native OS `<input type="date">`, `<select>`, and `<input type="number">` with built-in themed pickers ([src/components/transaction-pickers.tsx](file:///d:/Project/DompetApp/src/components/transaction-pickers.tsx)) inside [TransactionModal](file:///d:/Project/DompetApp/src/components/transaction-modal.tsx) (full-screen `ParallaxScreen` slide-over on mobile, centered `AnimatedModal` on desktop).
- **Field Order:** `Date → Account` *(→ `To Account` for Transfer)* `→ Category → Amount → Note` (with live note suggestions from past transactions).
- **Auto-Advance:** New transactions open directly to `Account → Category (or To Account) → Amount Keypad → Form` with **Note** left unfocused. Edit mode opens directly on the form with Delete (2-tap confirm) and Duplicate.

## ADR-010: Financial UX & Data Safety *(Updated for v2.1.1)*
- **Net Worth Visibility (`include_in_net_worth` & `hide_net_worth`):** Wallets have an outside **Eye / EyeOff** toggle to exclude tracking/receivable accounts from Dashboard Net Worth; Dashboard also has a privacy toggle to mask the Net Worth hero figure.
- **Category Icons & Signed Ledger Amounts:** Ledger rows show each category's custom icon (or gray `Tag` for Uncategorized) alongside color-coded `+`/`-` amounts.
- **Budget Pacing:** [BudgetsTab](file:///d:/Project/DompetApp/src/components/tabs/budgets-tab.tsx) displays a **Today** vertical pacing line calculated from the active billing cycle range plus **Remaining** (`left` / `Over`) figures, tappable Overall Monthly Cap, and tap-to-edit cards.
- **Unified Month Picker:** [MonthPickerBar](file:///d:/Project/DompetApp/src/components/month-picker.tsx) (`< Dec 2026 >`) opens a 4×3 Month + `< Year >` modal across Dashboard, Ledger, and Budgets.
- **Safe Reset & Backups:** [SettingsView](file:///d:/Project/DompetApp/src/components/views/settings-view.tsx) supports CSV/JSON export & import, plus **Reset All Data** (requiring `RESET` confirmation) which saves a JSON safety snapshot via [snapshot-service.ts](file:///d:/Project/DompetApp/src/lib/snapshot-service.ts).

---

## ADR-011: Offline Android APK via Capacitor (`v2.0.0`)
- **Decision:** Package the Next.js + Tailwind UI into an Android APK (`com.dompet.app`) using **Capacitor 9** serving a static export (`out/`), removing all cloud/auth/sync UI.
- **Why:** Reuses the entire React/Tailwind codebase and custom pickers with zero UI rewrite.

## ADR-012: Per-Record IndexedDB Persistence via Dexie (`v2.0.0`)
- **Decision:** Store `wallets`, `categories`, `transactions`, `budgets`, and `meta` (`settings`, `lastResetBackup`) in IndexedDB using **Dexie** ([src/lib/db.ts](file:///d:/Project/DompetApp/src/lib/db.ts)), loading into memory once on startup and persisting only changed rows per mutation.
- **First Launch:** Seeds default categories (with icons) plus `Cash` and `Main Bank` wallets at `0` balance ([src/lib/backup.ts](file:///d:/Project/DompetApp/src/lib/backup.ts)).

## ADR-013: Derived Wallet Balances & Currency-Aware Rounding (`v2.0.0`)
- **Decision:** Store `opening_balance` on each `WalletRecord` and compute `balance = roundMoney(opening_balance + Σ(transactions), currency)` in memory via `computeBalances()` ([src/lib/finance-math.ts](file:///d:/Project/DompetApp/src/lib/finance-math.ts)).
- **Why:** Guarantees balances never drift across imports, restores, or edits, and avoids floating-point drift using currency decimals (`0` for `IDR`/`JPY`, `2` for others).

## ADR-014: Local Backup Format v2 & Replace-All Restore (`v2.0.0`)
- **Decision:** Export JSON (`format: 2`) and CSV files via [src/lib/native-files.ts](file:///d:/Project/DompetApp/src/lib/native-files.ts), writing to `Documents/Dompet/` and opening the Android Share Sheet (`@capacitor/filesystem` + `@capacitor/share`, with browser download fallback in dev). JSON restore validates the backup (supporting both `format: 2` and legacy v1 exports), saves a silent pre-restore safety snapshot, and replaces all data atomically.

## ADR-015: Android Hardware Back Button & System Bars (`v2.0.0`, Updated `v2.1.1`)
- **Decision:** Mount [NativeBridge](file:///d:/Project/DompetApp/src/components/native-bridge.tsx) inside `FinanceProvider` to sync Android 15+ edge-to-edge status and navigation bars via `window.DompetNative.setSystemBars(hexColor, lightIcons)` in [MainActivity.java](file:///d:/Project/DompetApp/android/app/src/main/java/com/dompet/app/MainActivity.java) (persisted to `SharedPreferences` for flash-free cold starts), and forward `@capacitor/app` `backButton` events through `window.history.back()` (closing the topmost modal/slide-over first) or `App.exitApp()` at root.

## ADR-016: Data Integrity, Budget Templates & Manual Multi-Currency (`v2.1.0`)
- **Balance Adjustments (`exclude_from_stats`):** Post-creation wallet balance edits and CSV `"Balance Adjustment"` imports create `exclude_from_stats: true` transactions so wallet balances stay derived with a dated audit trail without inflating Dashboard/Ledger/Budget stats.
- **Transfer-Safe Wallet Delete:** Deleting a wallet converts transfers touching it into `exclude_from_stats: true` entries on the surviving wallet so surviving balances never drift.
- **Default & Overall Budgets:** `Budget.month = "default"` acts as a recurring template overridden by `"YYYY-MM"`; `Budget.category_id = "__total__"` provides an optional overall monthly spending cap.
- **Custom Wallet Order & Foreign-Currency Wallets:** `WalletRecord.order_seq` controls display order; optional `WalletRecord.currency` + `settings.sub_currencies` exchange rates + `native_amount`/`native_currency` on `Transaction` track foreign-currency wallets while keeping primary aggregations in `settings.currency`.

## ADR-017: 2-Axis Modular Pastel Theme System & Android 15+ System Bar Sync (`v2.1.1`)
- **Decision:** Separate theming into two independent HTML attributes (`data-mode="light" | "dark" | "amoled"` and `data-accent="lilac" | "sage" | "peach" | "sky" | "rose"`) managed by [src/lib/theme.ts](file:///d:/Project/DompetApp/src/lib/theme.ts) and semantic tokens in [src/app/globals.css](file:///d:/Project/DompetApp/src/app/globals.css), with offline-bundled `Nunito` typography and a flash-free `localStorage` boot script in [src/app/layout.tsx](file:///d:/Project/DompetApp/src/app/layout.tsx).
- **Why:** Allows 15 cohesive combinations from one token sheet without component branching, and fixes Android 15+ edge-to-edge system bar mismatches (e.g., AMOLED black vs Light gray) via native `SharedPreferences` + `@JavascriptInterface`.

## ADR-018: Swipeable `MainTabsPager`, Native `ParallaxScreen` Slide-Overs & Spring Sheets (`v2.1.1`)
- **Decision:** Keep the 4 main tabs mounted side-by-side inside [MainTabsPager](file:///d:/Project/DompetApp/src/components/main-tabs-pager.tsx) for 60fps direct-transform finger swiping (deferring Wallets/Budgets mount by 200ms and URL `replaceState` until settle), and push Settings, Sub Currencies, Categories, and mobile Transaction entry via [ParallaxScreen](file:///d:/Project/DompetApp/src/components/parallax-screen.tsx) (`380ms` open / `340ms` close, `-25%` background shift, `calc(100% + 48px)` shadow-clear exit, and post-mount `getBoundingClientRect()` layout flush).
- **Why:** Eliminates route-remount blank flashes when switching tabs and delivers native Android/iOS navigation physics inside Capacitor WebView.

## ADR-019: Global Payday Cycle, Custom Category Icons, Note Suggestions & `UiPreferencesContext` Split (`v2.1.1`)
- **Decision:**
  - Centralize billing cycle date math in [src/lib/billing-cycle.ts](file:///d:/Project/DompetApp/src/lib/billing-cycle.ts) (`month_start_day` 1–28 or `31` for Last Day of Month) and share across Dashboard, Ledger, and Budgets.
  - Centralize 36 curated Lucide category icons + English/Indonesian fallback inference in [src/lib/category-icons.tsx](file:///d:/Project/DompetApp/src/lib/category-icons.tsx), and prefix/substring note ranking in [src/lib/note-suggestions.ts](file:///d:/Project/DompetApp/src/lib/note-suggestions.ts).
  - Split `hideNetWorth`, `themeMode`, and `themeAccent` into `UiPreferencesContext` (`useUiPreferences`) inside [src/components/finance-provider.tsx](file:///d:/Project/DompetApp/src/components/finance-provider.tsx) and expose shared memoized `walletMap`/`categoryMap` so UI preference toggles never re-render unrelated mounted tabs.
