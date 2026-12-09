# Dompet

A dark-mode-first **offline personal finance Android app** built with Next.js 16 (static export), Capacitor 9, and IndexedDB (Dexie), designed for fast mobile entry and local backup/restore.

> **Current Version:** `v2.0.0` — see [CHANGELOG.md](./CHANGELOG.md) for release notes, [DECISIONS.md](./DECISIONS.md) for architecture & design decisions, and [REQUIREMENTS.md](./REQUIREMENTS.md) for build prerequisites.

---

## Features

- **Dashboard (`/`)**:
  - Total Net Worth (respecting per-wallet visibility), Monthly Income, Monthly Expense, and Net Cashflow with Savings Rate.
  - 6-Month Cashflow bar chart and interactive Expense Breakdown donut chart (tap any slice or legend row to jump to **Ledger** filtered to that category and month).
  - Budget alerts and recent transactions, with a top-right **Calendar** month/year switcher.
- **Ledger (`/transactions`)**:
  - Monthly view by default with a `< Dec 2026 >` 4×3 Month/Year grid picker and an **All** toggle.
  - Daily grouped headers, color-only amounts, 100-item **Load more** pagination, collapsible Search/Type/Wallet/Category filters, and a 1-tap **"Search across All Time"** prompt.
  - Tap any transaction row to edit, duplicate (with today's date), or delete (2-tap confirmation).
- **Self-Contained Transaction Entry**:
  - Fixed-height docked modal (`100dvh` on mobile) with built-in dark-mode **Calendar**, **Account/Category**, and **Amount numeric keypad** sheets—no OS keyboard popups until you tap **Note**.
  - Field order: **Date → Account** *(→ To Account for Transfer)* **→ Category → Amount → Note**, with auto-advance on new transactions.
- **Wallets & Categories (`/wallets`, `/categories`)**:
  - Manage Cash, Bank, E-Wallet, and Credit Card accounts with derived balances (`opening_balance + Σ transactions`).
  - Outside **Eye** toggle on each wallet card to include/exclude balances from Total Net Worth; tap any card to edit, archive, or delete.
  - Dedicated **Categories** page linked from Wallets to create, rename, recolor, and delete categories (with option to reassign transactions or leave Uncategorized).
- **Budgets (`/budgets`)**:
  - Monthly category spending limits with progress bars, **Today** date-pacing marker line, **Remaining** (`left` / `Over`) readout, and tap-to-edit cards.
- **100% Offline Local Storage & Backups (`/settings`)**:
  - Per-record IndexedDB persistence via Dexie with currency-aware rounding (`IDR`, `USD`, `EUR`, `SGD`, `MYR`, `GBP`, `JPY`, `AUD`).
  - Export CSV / JSON backup directly to `Documents/Dompet/` with Android Share Sheet integration.
  - Import CSV (auto-creates missing wallets/categories), Replace-All JSON Restore (with pre-restore safety snapshot), and **Reset All Data** (with automatic local JSON backup).

---

## Tech Stack

- **Framework:** Next.js `16.5.0` (App Router, `output: "export"`), React `19.3.1`, TypeScript
- **Styling:** Tailwind CSS v4, pure-CSS GPU-accelerated animations, `lucide-react`
- **Local Storage:** IndexedDB via `dexie` (`^4.4.7`)
- **Mobile Runtime:** Capacitor `9.1.1` (`@capacitor/android`, `app`, `filesystem`, `share`, `status-bar`)

---

## Getting Started

See [REQUIREMENTS.md](./REQUIREMENTS.md) for SDK, JDK, and keystore setup.

```powershell
# 1. Install dependencies
npm.cmd install

# 2. Run in browser for development (uses browser IndexedDB)
npm.cmd run dev

# 3. Run unit tests, typecheck, lint, and static export (out/)
npm.cmd test
npx.cmd tsc --noEmit
npm.cmd run lint
npm.cmd run build

# 4. Sync web bundle to Android & build signed release APK
npm.cmd run apk:release
```

---

## Project Documentation

- [DECISIONS.md](./DECISIONS.md) — Architecture & design decision history (ADRs) and invariants
- [REQUIREMENTS.md](./REQUIREMENTS.md) — Toolchain, packages, env vars, and signing keystore setup
- [TODO.md](./TODO.md) — Migration checklist and future enhancements
- [CHANGELOG.md](./CHANGELOG.md) — Versioned release history
- [AGENTS.md](./AGENTS.md) — Agent rules and Next.js 16 notes
