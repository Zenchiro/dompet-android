# Changelog

All notable changes to **Dompet** are documented in this file.

## [2.0.0] - 2026-12-09
### Changed (Breaking)
- **Offline Android APK**: Converted Dompet into a standalone offline Android app (`com.dompet.app`) via Capacitor static export, keeping the exact same UI and UX.
- **Removed Cloud & PWA**: Removed Supabase Auth/Postgres/Realtime, Vercel deployment scaffolding, PWA manifest, and service worker.
- **Local IndexedDB Storage**: Replaced `localStorage` JSON blobs with per-record IndexedDB persistence via Dexie (`src/lib/db.ts`).
- **Derived Wallet Balances**: Wallet balances are now computed as `opening_balance + Σ(transactions)` with currency-aware rounding (`src/lib/finance-math.ts`).
- **Local Backup & Replace-All Restore**: JSON/CSV exports save to `Documents/Dompet/` and open the Android Share Sheet; JSON restore uses replace-all semantics with an automatic pre-restore safety snapshot.
- **Native Integration**: Added Android hardware back button handling (via `useModalBackHandler` + `@capacitor/app`) and dark status bar (`#090d16`).

## [1.16.2] - 2026-12-09
### Improved
- Minimalist underline rows in the Transaction modal (`Date`, `Account`, `Category`, `Amount`, `Note`) without trailing chevrons, with type-matched active underline highlights (rose, emerald, sky).

## [1.16.1] - 2026-12-08
### Improved
- Fixed-height docked layout in Transaction modal: pinned the top form & action buttons so switching between Date, Account, Category, and Amount pickers below never shifts the UI.

## [1.16.0] - 2026-12-08
### Improved
- Reordered Transaction modal fields to **Date → Account → Category → Amount → Note** (removing quick chips).
- Replaced native `<input type="date">`, `<select>`, and `<input type="number">` with built-in dark-mode **Calendar**, **Account/Category**, and **Amount numeric keypad** sheets.
- Added auto-advance flow on New Transaction (`Account → Category/To Account → Amount → Form`) while leaving Edit mode directly on the form.

## [1.15.0] - 2026-12-08
### Improved
- **Incremental Delta Sync**: Fetches only rows modified since the last sync cursor (`updated_at > cursor`) instead of re-downloading your full history on every app open.
- **Realtime Payload Merging**: Merges live `postgres_changes` payloads directly into local state with zero extra queries.
- **Soft-Delete Support**: Added `deleted_at` columns and updated `sync_wallet_balance()` trigger so deletions sync cleanly across devices.

## [1.14.0] - 2026-12-08
### Improved
- Switched Dashboard navigation icon to a `Home` icon on mobile bottom bar and desktop sidebar.
- Added a **Today** date-pacing marker line on Total Monthly Budget and Category Budget progress bars (with a `Today` pointer tag above the total bar), plus Remaining (`left` / `Over`) figures.

## [1.13.0] - 2026-12-08
### Improved
- Expanded mobile bottom navigation buttons to full-width/height hit targets with zero dead space between icons.
- Made Wallet cards tap-to-edit (moving Archive & Delete inside the modal and keeping only the Eye Net Worth toggle outside).
- Replaced separate Month/Year selects with a unified `< Dec 2026 >` bar that opens a 4×3 Month + `< Year >` picker modal (with `THIS MONTH` shortcut) across Dashboard, Ledger, and Budgets.

## [1.12.0] - 2026-12-08
### Improved
- Streamlined mobile bottom bar to 4 icon-only tabs (Dashboard, Ledger, Wallets, Budgets) without text labels.
- Dashboard-only mobile top header with icon-only Sync indicator and Settings gear icon; removed the Dompet title bar on other tabs for more content space.
- Moved Categories button into Wallets; unified floating `+` button across Wallets and Budgets; made Budget cards tap-to-edit; removed `+` / `-` signs on Ledger in favor of color-only indicators.

## [1.11.0] - 2026-12-08
### Improved
- Pure-CSS GPU-accelerated animations (`prefers-reduced-motion` aware): mobile bottom-sheet slide-up, desktop modal pop-in, smooth tab transitions, collapsible panel animations, 500ms chart/budget bar fills, and tactile tap feedback.

## [1.10.0] - 2026-12-08
### Added
- 1-tap Wallet & Category chips and a **Duplicate** button in the Transaction modal.
- Interactive Dashboard Donut chart (tap a slice or legend item to open Ledger filtered to that category & month).
- Category filter and 1-tap **Search across All Time** prompt in Ledger.
- Offline Mutation Queue (`localStorage`) with `Offline (X queued)` badge and automatic sync when back online.

## [1.9.0] - 2026-12-08
### Added
- Dedicated `/categories` management page linked from Settings (create, rename, recolor, and delete with optional transaction reassignment or Uncategorized).
- App version numbering and in-app Changelog viewer in Settings.

## [1.8.0] - 2026-12-08
### Improved
- Mobile hardware/gesture Back button now closes open modals (Transaction, Wallet, Budget, Reset) instead of navigating away from the current tab.

## [1.7.0] - 2026-12-07
### Added
- Paginated Supabase transaction fetching beyond the 1,000-row API limit.
- **Reset All Data** with automatic JSON file download and `localStorage` recovery snapshot.
- **Import JSON Backup** and **Restore Last Auto-Backup** in Settings.

## [1.6.0] - 2026-12-07
### Improved
- Optimistic UI updates, instant `localStorage` cache hydration, and debounced Realtime sync.
- Fixed Ledger frame-1 render hiccup, added 100-item **Load more** pagination, and deferred background cache serialization.

## [1.5.0] - 2026-12-07
### Improved
- Floating lower-right `+` button on Dashboard and Ledger, plus collapsible top-right Search/Filter icon on Ledger.
- Tap-to-edit Ledger rows with 2-tap Delete inside the Transaction modal.
- Collapsible Calendar month/year switchers on Dashboard and Budgets; removed modal `autoFocus` on mobile.

## [1.4.0] - 2026-12-07
### Improved
- Monthly Ledger view with `<` / `>` month/year switcher, `All` toggle, and daily grouped headers.
- Refined Dashboard Net Worth hero card, `tabular-nums` alignment, and mobile safe-area bottom nav.

## [1.3.0] - 2026-12-07
### Added
- Eye (`Include in Net Worth`) toggle on wallet cards and wallet modal.

## [1.2.0] - 2026-12-07
### Improved
- Batch CSV importer that auto-creates missing wallets and categories.

## [1.0.0] - 2026-12-07
### Added
- Initial Vercel release: Next.js PWA, Supabase auth & real-time multi-device sync, Dashboard analytics, Wallets, Ledger, Budgets, configurable currency, and CSV/JSON export.
