# Dompet

A dark-mode-first **personal finance Progressive Web App (PWA)** built with Next.js 16 and Supabase, designed for fast mobile entry and real-time multi-device sync between your phone and desktop.

> **Current Version:** `v1.16.1` — see [CHANGELOG.md](./CHANGELOG.md) for release notes and [DECISIONS.md](./DECISIONS.md) for architecture & design decisions.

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
  - Manage Cash, Bank, E-Wallet, and Credit Card accounts.
  - Outside **Eye** toggle on each wallet card to include/exclude balances from Total Net Worth; tap any card to edit, archive, or delete.
  - Dedicated **Categories** page linked from Wallets to create, rename, recolor, and delete categories (with option to reassign transactions or leave Uncategorized).
- **Budgets (`/budgets`)**:
  - Monthly category spending limits with progress bars, **Today** date-pacing marker line, **Remaining** (`left` / `Over`) readout, and tap-to-edit cards.
- **Offline-First Multi-Device Sync**:
  - Instant startup from `localStorage` cache, **Incremental Delta Sync** (`updated_at > cursor` + `deleted_at` soft-deletes), **Realtime payload merging**, and an **Offline Mutation Queue** that auto-syncs when back online.
  - Falls back to **Local Demo Mode** automatically if Supabase is not configured.
- **Settings & Data (`/settings`)**:
  - Configurable primary currency (`IDR`, `USD`, `EUR`, `SGD`, `MYR`, `GBP`, `JPY`, `AUD`).
  - Export CSV / JSON backup, Import CSV (auto-creates missing wallets/categories in batches), Import JSON backup, and **Reset All Data** (with automatic local JSON backup).

---

## Tech Stack

- **Framework:** Next.js `16.5.0` (App Router, Turbopack, `cacheComponents`), React `19.3.1`, TypeScript
- **Styling:** Tailwind CSS v4, pure-CSS GPU-accelerated animations, `lucide-react`
- **Backend & Sync:** Supabase (PostgreSQL, Row Level Security, Auth, Realtime)

---

## Getting Started

### 1. Install & Run Locally (Demo Mode)
Dompet works out of the box in **Local Demo Mode** (`localStorage`) without any backend setup:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 2. Enable Cloud Sync (Supabase)
1. Create a free project at [supabase.com](https://supabase.com).
2. In **Supabase Dashboard → SQL Editor → New query**, paste and run [supabase/schema.sql](./supabase/schema.sql).
3. Copy [.env.example](./.env.example) to `.env.local` and add your project credentials:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```
4. In **Supabase Dashboard → Authentication → URL Configuration**, add your app URL and `/auth/callback` (e.g. `http://localhost:3000/auth/callback` and `https://your-app.vercel.app/auth/callback`) to **Redirect URLs**.
5. Restart `npm run dev` and sign up/sign in.

### 3. Deploy to Vercel & Install as PWA
1. Push your repository to GitHub and import it on [vercel.com](https://vercel.com).
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel **Environment Variables** and deploy.
3. Open your `https://...vercel.app` URL on your phone (Chrome on Android → **Install app**, Safari on iOS → **Share → Add to Home Screen**) or desktop browser to install it as a standalone app.

---

## Project Documentation

- [DECISIONS.md](./DECISIONS.md) — Architecture & design decision history (ADRs) and invariants
- [CHANGELOG.md](./CHANGELOG.md) — Versioned release history
- [AGENTS.md](./AGENTS.md) — Agent rules and Next.js 16 notes
