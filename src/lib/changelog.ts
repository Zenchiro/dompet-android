export interface ChangelogEntry {
  version: string;
  date: string;
  title: string;
  changes: string[];
}

export const APP_VERSION = "2.1.1";

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "2.1.1",
    date: "2026-12-23",
    title: "Pastel Themes, Payday Cycle, Custom Icons & Native Animations",
    changes: [
      "Added 2-axis pastel theme system (Light, Dark, AMOLED × 5 accents) with offline Nunito font and Android 15+ system bar sync",
      "Added global Monthly Start Day (payday billing cycle) synced across Dashboard, Ledger, and Budgets, plus Net Worth privacy toggle",
      "Added 36 custom category icons, Investment wallet type, Sub Currencies rate manager, and smart Note recommendations",
      "Upgraded navigation to swipeable 4-tab pager, gliding pastel bottom bar pill, calm parallax slide-overs, spring bottom-sheet modals, and smooth drag-to-reorder wallets",
      "Optimized rendering with isolated UI preferences context, cached formatters, deferred search, and memoized GPU charts",
    ],
  },
  {
    version: "2.1.0",
    date: "2026-12-09",
    title: "Data Integrity, Default & Cap Budgets, Wallet Order & Multi-Currency",
    changes: [
      "Added balance adjustment tracking (exclude_from_stats) so wallet reconciliations & CSV adjustments do not inflate Income/Expense totals",
      "Made wallet deletion transfer-safe by preserving transfer effects on surviving wallets",
      "Added currency-aware rounded aggregation (sumMoney) across Dashboard, Ledger, Wallets, and Budgets",
      "Added recurring default monthly budgets ('default' template + YYYY-MM overrides) and an optional Overall Monthly Cap",
      "Added custom wallet ordering (order_seq) and optional foreign-currency wallets with manual primary-currency conversion",
    ],
  },
  {
    version: "2.0.0",
    date: "2026-12-09",
    title: "Offline Android APK & Local IndexedDB Storage",
    changes: [
      "Converted Dompet into a standalone offline Android APK using Capacitor (same UI & UX)",
      "Replaced Supabase cloud sync, auth, and Vercel PWA files with local IndexedDB (Dexie) per-record persistence",
      "Switched wallet balances to derived calculation (opening_balance + transactions) with currency-aware rounding",
      "Added native Android export & share to Documents/Dompet/ and replace-all JSON restore with pre-restore safety snapshots",
      "Added Android hardware back button integration (modals close first, then navigation, then app exit)",
    ],
  },
  {
    version: "1.16.2",
    date: "2026-12-09",
    title: "Minimalist Underline Transaction Form",
    changes: [
      "Replaced rounded pill boxes in the Transaction form with clean borderless underline rows",
      "Added type-matched active underline highlights (rose for Expense, emerald for Income, sky for Transfer) and removed trailing chevrons",
    ],
  },
  {
    version: "1.16.1",
    date: "2026-12-08",
    title: "Fixed-Height Docked Transaction Pickers",
    changes: [
      "Pinned the Transaction modal form in a fixed-height top section with pickers docked below so switching fields never jumps the UI",
    ],
  },
  {
    version: "1.16.0",
    date: "2026-12-08",
    title: "Custom Transaction Pickers & Auto-Advance Flow",
    changes: [
      "Reordered Transaction modal fields to Date → Account → Category → Amount → Note",
      "Replaced native OS pickers with custom dark-mode Calendar, Account/Category sheets, and built-in Amount numeric keypad",
      "Added auto-advance flow on New Transaction (Account → Category/To Account → Amount → Form) with zero unwanted keyboard popups",
    ],
  },
  {
    version: "1.15.0",
    date: "2026-12-08",
    title: "Incremental Delta Sync & Live Payload Merging",
    changes: [
      "Upgraded cloud sync to fetch only rows updated since your last sync cursor instead of re-downloading all 1,400+ rows on app open",
      "Added soft-delete (deleted_at) support and updated balance triggers so deletions sync cleanly across devices",
      "Upgraded Supabase Realtime to merge changed rows directly in memory with zero extra re-fetch queries",
    ],
  },
  {
    version: "1.14.0",
    date: "2026-12-08",
    title: "Home Icon & Budget Today Pacing Line",
    changes: [
      "Changed Dashboard navigation icon to a Home icon across mobile and desktop",
      "Added 'Today' date-pacing marker line on Total and Category budget bars for the active month",
      "Added Remaining ('left' / 'Over') readout on budget cards",
    ],
  },
  {
    version: "1.13.0",
    date: "2026-12-08",
    title: "Full-Width Nav, Tap-to-Edit Wallets & Month Grid Picker",
    changes: [
      "Expanded mobile bottom bar tabs to full-width/height hit targets with zero gaps between icons",
      "Made Wallet cards tap-to-edit with Archive & Delete inside the modal (leaving only the Eye toggle outside)",
      "Replaced separate Month/Year dropdowns with a unified < Dec 2026 > bar and 4x3 Month/Year picker modal across Dashboard, Ledger, and Budgets",
    ],
  },
  {
    version: "1.12.0",
    date: "2026-12-08",
    title: "Streamlined Mobile Navigation & UI Consistency",
    changes: [
      "Reduced mobile bottom bar to 4 icon-only tabs (Dashboard, Ledger, Wallets, Budgets)",
      "Moved Settings gear icon and icon-only Sync indicator to Dashboard's top-right header, and hid the Dompet title bar on other tabs",
      "Moved Categories management button into the Wallets tab",
      "Unified floating '+' button across Wallets and Budgets, made Budget cards tap-to-edit, and switched Ledger amounts to color-only",
    ],
  },
  {
    version: "1.11.0",
    date: "2026-12-08",
    title: "Fluid GPU-Accelerated Animations",
    changes: [
      "Added slide-up bottom sheets on mobile and scale-in modals on desktop",
      "Added smooth page transitions and collapsible panel animations for Calendar, Filters, and Changelog",
      "Added 500ms ease-out bar transitions on Cashflow & Budget charts and tactile press feedback",
    ],
  },
  {
    version: "1.10.0",
    date: "2026-12-08",
    title: "Quick Chips, Interactive Charts & Offline Queue",
    changes: [
      "Added 1-tap Wallet & Category chips and a Duplicate button in the Transaction modal",
      "Made Dashboard Donut chart slices/legend clickable to jump straight to filtered Ledger",
      "Added Category filter and 1-tap 'Search across All Time' prompt in Ledger",
      "Added Offline Mutation Queue in localStorage that auto-syncs when back online",
    ],
  },
  {
    version: "1.9.0",
    date: "2026-12-08",
    title: "Categories Management & Changelog",
    changes: [
      "Added dedicated /categories page linked from Settings to create, rename, recolor, and delete categories",
      "Added delete options to reassign transactions to another category or leave them Uncategorized",
      "Added app version numbering and in-app Changelog in Settings",
    ],
  },
  {
    version: "1.8.0",
    date: "2026-12-08",
    title: "Mobile Back Button Modal Support",
    changes: [
      "Pressing the phone Back button while a modal is open now closes the modal instead of leaving the current tab",
    ],
  },
  {
    version: "1.7.0",
    date: "2026-12-07",
    title: "Full History Sync, Reset & JSON Restore",
    changes: [
      "Paginated Supabase transaction queries beyond the 1,000-row API limit",
      "Added Reset All Data with automatic JSON download and localStorage recovery backup",
      "Added Import JSON Backup and 1-click Restore Last Auto-Backup",
    ],
  },
  {
    version: "1.6.0",
    date: "2026-12-07",
    title: "Performance & Instant UI",
    changes: [
      "Added optimistic UI updates and localStorage cache for 0ms startup",
      "Fixed Ledger frame-1 full-list render hiccup and added 100-item Load More pagination",
      "Deferred cache writes to idle frames and debounced Realtime sync",
    ],
  },
  {
    version: "1.5.0",
    date: "2026-12-07",
    title: "Mobile Ergonomics & Calendar Switchers",
    changes: [
      "Added floating '+' button on Dashboard & Ledger and collapsible Ledger filter icon",
      "Made Ledger rows tap-to-edit with 2-tap Delete inside the modal",
      "Added Calendar month/year switchers to Dashboard and Budgets, and removed modal autofocus on mobile",
    ],
  },
  {
    version: "1.4.0",
    date: "2026-12-07",
    title: "Monthly Ledger & UI Polish",
    changes: [
      "Defaulted Ledger to the current month with < / > month/year controls and daily grouping",
      "Refined Dashboard Net Worth hero card, tabular numerals, and mobile safe-area bottom nav",
    ],
  },
  {
    version: "1.3.0",
    date: "2026-12-07",
    title: "Net Worth Visibility Toggle",
    changes: [
      "Added Eye toggle on every wallet card and modal to include or exclude balances from Total Net Worth",
    ],
  },
  {
    version: "1.2.0",
    date: "2026-12-07",
    title: "Batch CSV Importer",
    changes: [
      "Upgraded CSV importer to auto-create missing wallets/categories and batch-insert in chunks of 200",
    ],
  },
  {
    version: "1.0.0",
    date: "2026-12-07",
    title: "Initial Release on Vercel",
    changes: [
      "Launched Dompet PWA with Supabase cloud sync, Wallets, Ledger, Budgets, Dashboard charts, configurable currency, and CSV/JSON export",
    ],
  },
];
