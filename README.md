# Dompet

An **offline personal finance Android app** built with Next.js 16 (static export), Capacitor 9, and IndexedDB (Dexie), featuring a modular pastel theme system, native-feeling gestures, fast mobile entry, and local backup/restore.

> **Current Version:** `v2.1.1` — see [CHANGELOG.md](./CHANGELOG.md) for release notes, [DECISIONS.md](./DECISIONS.md) for architecture & design decisions, and [REQUIREMENTS.md](./REQUIREMENTS.md) for build prerequisites.

---

## Features

- **2-Axis Modular Pastel Theme System**:
  - 3 base modes (**Light** default, **Dark**, **AMOLED**) × 5 pastel accents (**Lilac**, **Sage**, **Peach**, **Sky**, **Rose**), paired with offline-bundled **Nunito** typography and Android 15+ native status/navigation bar sync.
- **Swipeable 4-Tab Navigation & Native Transitions**:
  - Finger-tracking horizontal swipe pager (`MainTabsPager`) across **Dashboard**, **Ledger**, **Wallets**, and **Budgets**, with a floating capsule bottom bar (gliding soft pastel pill + spring icon pop).
  - Native parallax slide-overs (`ParallaxScreen`) for **Settings**, **Sub Currencies**, **Categories**, and mobile **Add/Edit Transaction**, plus spring bottom-sheet modals (`AnimatedModal`) with swipe-down dismiss and LIFO hardware Back support.
- **Dashboard (`/`)**:
  - Flat pastel Total Net Worth hero card with privacy toggle (**Eye / EyeOff**), compact Monthly Income/Expense cards, Net Cashflow strip with Savings Rate, 6-Month Cashflow bar chart, interactive Expense Breakdown donut chart, budget alerts, and recent transactions.
  - Global payday billing cycle (`month_start_day`, supporting `1–28` or Last Day of Month) synced across Dashboard, Ledger, and Budgets.
- **Ledger (`/transactions`)**:
  - Cycle-aware monthly view with `< Dec 2026 >` 4×3 Month/Year picker and **All** toggle, daily grouped headers, custom category icons with `+`/`-` signs, deferred-search filtering, and tap-to-edit/duplicate/delete.
- **Self-Contained Transaction Entry**:
  - Full-screen mobile slide-over with built-in **Calendar**, **Account/Category**, and **Amount numeric keypad** sheets, plus smart **Note** recommendations from past transactions.
  - Field order: **Date → Account** *(→ To Account for Transfer)* **→ Category → Amount → Note**, with auto-advance on new transactions.
- **Wallets & Categories (`/wallets`, `/categories`)**:
  - Manage **Cash**, **Bank**, **E-Wallet**, **Credit Card**, and **Investment** accounts with derived balances (`opening_balance + Σ transactions`), foreign-currency wallet support with **Sub Currencies** exchange rates, Net Worth visibility toggle, and hold-to-drag wallet reordering.
  - Dedicated **Categories** screen with 36 curated Lucide icons, color swatches, and transaction reassignment on delete.
- **Budgets (`/budgets`)**:
  - Default recurring monthly templates (`default`) with per-month overrides, tappable **Overall Monthly Cap**, category spending limits with **Today** pacing marker, and **Remaining** (`left` / `Over`) readouts.
- **100% Offline Local Storage & Backups (`/settings`)**:
  - Per-record IndexedDB persistence via Dexie with currency-aware rounding (`IDR`, `USD`, `EUR`, `SGD`, `MYR`, `GBP`, `JPY`, `AUD`).
  - Export CSV / JSON backup (`format: 2`) to `Documents/Dompet/` with Android Share Sheet integration, batch CSV import, replace-all JSON restore, and **Reset All Data** with automatic safety snapshots.

---

## Tech Stack

- **Framework:** Next.js `16.5.0` (App Router, `output: "export"`), React `19.3.1`, TypeScript
- **Styling:** Tailwind CSS v4, CSS custom property theme tokens, GPU-accelerated transitions, `lucide-react`
- **Local Storage:** IndexedDB via `dexie` (`^4.4.7`) *(planned future migration to SQLite 3)*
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
- [TODO.md](./TODO.md) — Roadmap and future enhancements
- [GAPS.md](./GAPS.md) — Money Manager feature comparison and implemented status
- [CHANGELOG.md](./CHANGELOG.md) — Versioned release history
- [AGENTS.md](./AGENTS.md) — Agent rules, project map, and doc sync triggers
