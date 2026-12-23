# Project Rules for AI Agents

## 1. Project Map
*(Keep this section synced with the actual codebase whenever top-level folders or shared modules are added, removed, or renamed.)*
- `src/app/`: Next.js App Router pages (`/`, `/transactions`, `/wallets`, `/budgets`, `/categories`, `/settings`, `/settings/sub-currencies`).
- `src/components/`: Shared UI shell (`app-shell.tsx`, `main-tabs-pager.tsx`, `parallax-screen.tsx`, `collapsible-panel.tsx`, `tabs/`, `views/`), charts (`charts.tsx`), modals (`animated-modal.tsx`, `transaction-modal.tsx`, `transaction-pickers.tsx`, `wallet-form-modal.tsx`, `budget-form-modal.tsx`, `month-picker.tsx`), Capacitor bridge (`native-bridge.tsx`), and state provider (`finance-provider.tsx`).
- `src/lib/`: Domain & persistence modules (`types.ts`, `theme.ts`, `finance-math.ts`, `billing-cycle.ts`, `category-icons.tsx`, `note-suggestions.ts`, `db.ts`, `backup.ts`, `snapshot-service.ts`, `csv.ts`, `currency.ts`, `native-files.ts`, `changelog.ts`, `use-modal-back.ts`, `__tests__/finance.test.ts`).
- `android/`: Capacitor 9 Android project (`com.dompet.app`).
- `public/`: Static image assets (`logo.png`).
- `Research/`: Read-only Money Manager `.mmbak` reference data.
- Root docs: `README.md`, `DECISIONS.md`, `REQUIREMENTS.md`, `TODO.md`, `CHANGELOG.md`, `GAPS.md`.

## 2. How to Work With Me
- **Plan before structural changes:** Before making significant structural changes—such as introducing new shared modules, changing architecture, modifying data structures, or running migrations—share a brief plan (files affected, existing code to reuse, and potential risks) and wait for my approval. Small, clearly scoped changes across multiple files do not require approval.
- **Grow in layers:** Build the smallest complete, end-to-end version that satisfies current requirements, then extend it as needs become clear. Avoid speculative abstractions for hypothetical future needs.
- **Plain English:** Explain changes, trade-offs, and errors in simple, non-technical language.
- **Protect data & work:** Never delete saved data, reset databases, run destructive migrations, overwrite config/environment files, or discard/reset pre-existing uncommitted user changes without approval.

## 3. Reuse & Code Organization
- **Inspect before creating:** Search the codebase first and reuse or extend existing components and logic whenever possible.
- **Use existing packages first:** Prefer existing dependencies when they fit the requirement. Check their documentation and types before use, and avoid unnecessary custom implementations or new dependencies.
- **No generic `helpers` or `utils`:** Do not create catch-all `helpers`/`utils` files (and do not add to existing ones in older projects).
- **Keep code where it belongs:** Keep single-use logic close to its caller by default. Extract it into a focused, clearly named module (e.g., `currency`, `date`, `Button`, `Modal`) only when it is reused or represents an independent domain/data responsibility worth testing on its own.
- **One source of truth:** Each business rule, calculation, and piece of state must have one authoritative source. Derive dependent values instead of duplicating them.
- **Fix root causes:** Prefer clean, maintainable fixes over workarounds. If a proper fix requires touching shared code outside the immediate file, propose it rather than patching around it.
- **Prevent giant files:** If a file grows overly large or mixes unrelated responsibilities, flag it and propose splitting it by feature.

## 4. Cleanliness & Restraint
- **No dead code:** Remove unused imports, exports, and code made obsolete by your current changes. Avoid unrelated cleanup, never leave commented-out code, and do not create `V2`/`Old` copies.
- **Stay in scope:** Only change what is needed for the task. Mention unrelated issues instead of silently rewriting other parts of the app.
- **Dependencies:** Ask for approval before installing new packages.
- **Follow existing conventions:** Match the project's established architecture, naming, and patterns unless we agree to improve them.

## 5. Documentation & Continuity
- **Self-contained repository:** The repository must contain everything a new agent needs to understand and continue the project. Never rely on chat history as the only source of important context.
- **Read first:** Before making changes, read `README.md`, `DECISIONS.md`, and `ARCHITECTURE.md` (if present).
- **Keep docs current and minimal:** Update relevant documentation whenever implementation changes make it outdated (especially setup, commands, architecture, data flow, and important limitations). Keep documentation concise and avoid duplication:
  - `README.md`: Setup, usage, commands, and known limitations or unfinished work.
  - `DECISIONS.md`: Non-obvious technical decisions and *why* they were made.
  - `ARCHITECTURE.md`: Create *only* when project complexity justifies it, to document overall architecture, data flow, where core logic lives, and how storage/components interact.
- **Doc Sync Trigger Table:**
  - Added, renamed, or deleted shared module / folder → update `AGENTS.md` Project Map.
  - User-facing feature added or changed → update `README.md` and `CHANGELOG.md` (`## [Unreleased]` or release section) + `src/lib/changelog.ts` on version bumps.
  - Architecture, data model, native bridge, or animation decision → add/update an ADR in `DECISIONS.md`.
  - Roadmap or Money Manager gap completed → update `TODO.md` / `GAPS.md`.
- **Handoff:** After non-trivial tasks, give a brief summary: what changed and why, key files affected, checks run and results, and any known issues or next steps.

## 6. Verification
- Run all applicable, already-configured checks below and the production build (when supported) after your final code edit.
- **Doc Sync Gate:** Before any `apk:release` build or final handoff on a non-trivial change, check the Doc Sync Trigger Table above and update any affected docs.
- Do not invent commands or install new tools/configs just to satisfy this section.
- Never claim a check passed unless you actually ran it after your last edit; if a check cannot run, state why.

### Project Commands
*(On Windows PowerShell, use `npm.cmd` / `npx.cmd` if script execution policy blocks `.ps1` shims.)*
- Typecheck: `npx.cmd tsc --noEmit`
- Lint: `npm.cmd run lint`
- Tests: `npm.cmd test`
- Build: `npm.cmd run build` (and `npx.cmd cap sync android` / `npm.cmd run apk:release` for Android)
