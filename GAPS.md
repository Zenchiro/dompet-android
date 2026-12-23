# Money Manager (`.mmbak`) vs. Dompet (`v2.1.0`) — Gap & Architecture Analysis

> **Scope & Evidence:** Based on read-only inspection of `Research/MM(12-7-26-142900).mmbak` (SQLite 3, `user_version = 19`, 19 tables) compared against Dompet `v2.1.0` (`src/lib/types.ts`, `src/lib/db.ts`, `src/lib/finance-math.ts`, `src/lib/backup.ts`, `src/components/finance-provider.tsx`). Original `v2.0.0` entries are preserved below with `v2.1.0` implementation status notes added.

---

## 1. Capabilities Dompet Already Supports

| Capability | Money Manager Approach | Dompet `v2.1.0` Approach |
|---|---|---|
| **Accounts / Wallets** | `ASSETS` + `ASSETGROUP` (`NIC_NAME`, `groupUid`, `ORDERSEQ`, `ZDATA` hidden, `ZDATA2` exclude from total) | `wallets` in IndexedDB (`name`, `type`, `color`, `icon`, `is_archived`, `include_in_net_worth`, `order_seq`, optional `currency`, `native_opening_balance`), with hold-to-drag reordering *(updated in `v2.1.0`)* |
| **Income / Expense / Transfer** | `INOUTCOME` (`DO_TYPE`: `'0'` income, `'1'` expense, `'3'`/`'4'` paired transfer rows linked by `txUidTrans`) | `transactions` (`type`: `'income' \| 'expense' \| 'transfer'`, single row with `wallet_id` + `to_wallet_id`, optional `exclude_from_stats`, `native_amount`, `native_currency`) *(updated in `v2.1.0`)* |
| **Categories** | `ZCATEGORY` (`TYPE`: `0` income, `1` expense) | `categories` (`type`: `'income' \| 'expense'`, `name`, `color`, `icon`) |
| **Monthly & Overall Budgets** | `BUDGET` + `BUDGET_AMOUNT` (`targetUid`, `BUDGET_PERIOD = 0` default or `YYYYMM` override, `IS_TOTAL = 1`) | `budgets` (`category_id` or `"__total__"`, `month` `"YYYY-MM"` or `"default"` template, `amount`) via `resolveMonthBudgets()` *(updated in `v2.1.0`)* |
| **Primary & Sub Currencies** | `CURRENCY` (`IS_MAIN_CURRENCY = 1`, `RATE`) | `settings.currency` (`IDR`, `USD`, `EUR`, `SGD`, `MYR`, `GBP`, `JPY`, `AUD`) + `settings.sub_currencies` (`/settings/sub-currencies`) *(updated in `v2.1.0`)* |
| **Local Backup & Restore** | Binary `.mmbak` SQLite 3 database export/import | Format-2 JSON export (`Documents/Dompet/` + Share Sheet) & Replace-All JSON/CSV import |
| **Derived Account Balances** | Computed dynamically from `INOUTCOME` rows (no stored balance column on `ASSETS`) | Computed dynamically in memory via `computeBalances()`, `computeNativeBalances()`, and `sumMoney()` (`opening_balance + Σ transactions`, live `native_balance × rate` for foreign wallets) *(updated in `v2.1.0`)* |

---

## 2. Capabilities Dompet Partially Supports

| Capability | What Money Manager Has | What Dompet Has Today | Gap |
|---|---|---|---|
| **Balance Adjustments** | Dedicated `DO_TYPE` `'7'` (positive) and `'8'` (negative) with system `ctgUid = '-4'` ("Difference"), separate from regular income/expense analytics | **Resolved in `v2.1.0`:** Wallet balance edits & CSV `"Balance Adjustment"` rows create dated `exclude_from_stats: true` transactions (`Adj` badge in Ledger) excluded from Dashboard/Ledger/Budget stats | Originally in `v2.0.0`, edits mutated `opening_balance` and CSV adjustments inflated totals *(Implemented in `v2.1.0`)* |
| **Multi-Currency** | `CURRENCY` table with `RATE`, `DECIMAL_POINT`, `SYMBOL`; `ASSETS.currencyUid`; `INOUTCOME` stores both `ZMONEY` (main currency) and `IN_ZMONEY` / `AMOUNT_ACCOUNT` (account currency) | **Resolved in `v2.1.0`:** Optional `WalletRecord.currency`, `settings.sub_currencies` (`/settings/sub-currencies` numpad rate editor), native wallet display + live `IDR` Net Worth conversion, and foreign-currency keypad + editable primary equivalent in `TransactionModal` | Originally single-currency globally in `v2.0.0`; note: historical transactions keep their recorded primary amount unless edited *(Implemented in `v2.1.0`)* |
| **Account Grouping & Ordering** | `ASSETGROUP` (11 groups: Accounts, Card, Debit Card, Savings, Loan, Top-Up/Prepaid, Others, Investments, Overdrafts, Insurance, Cash) + `ORDERSEQ` custom sort | 4 `WalletType` values (`cash`, `bank`, `ewallet`, `credit`), ordered by `order_seq` via hold-to-shake drag-and-drop *(updated in `v2.1.0`)* | Custom sort order **implemented in `v2.1.0`**; fewer semantic groups (`savings` / `investments` / `loan` intentionally omitted) |
| **Budget Templates** | `BUDGET_AMOUNT` supports `BUDGET_PERIOD = 0` (recurring default) + `YYYYMM` per-month overrides, plus `IS_TOTAL = 1` overall budget | **Resolved in `v2.1.0`:** Supports `month = "default"` recurring templates, `YYYY-MM` overrides, and `category_id = "__total__"` Overall Monthly Cap (tappable summary card) | Originally explicit per-month rows only in `v2.0.0` *(Implemented in `v2.1.0`)* |
| **Category Hierarchy** | 2-level parent/child (`ZCATEGORY.pUid`, `STATUS = 2`), toggleable via `ZETC.use_sub_category` | Flat 1-level categories (`"Parent - Sub"` naming convention on CSV import) | No native parent-child grouping in analytics or pickers |
| **Search & Filtering** | Indexed queries on `WDATE`, `ZDATE`, `DO_TYPE`, `assetUid`, `ctgUid`, `currencyUid`, `TX_TAG` | In-memory filtering on Ledger (Search, Type, Wallet, Category, Month/All Time) | Sufficient for <10k rows; no tag filtering |

---

## 3. Capabilities Dompet Does Not Support

| Capability | Money Manager Tables / Fields | Complexity to Adopt |
|---|---|---|
| **Recurring & Installment Transactions** | `REPEATTRANSACTION` (`REPEAT_TYPE`, `NEXT_DATE`, `END_DATE`, `MARK`) + `INOUTCOME.cardDivideUid` / `CARDDIVIDMONTH` | Medium |
| **Favorite / Template Transactions** | `FAVTRANSACTION` (1-tap preset `assetUid`, `toAssetUid`, `ctgUid`, `AMOUNT_SUB`, `MEMO`) | Low |
| **Credit Card Billing Cycle & Auto-Pay** | `ASSETS.CARD_DAY_FIN`, `CARD_DAY_PAY`, `IS_CARD_AUTO_PAY`, `cardAssetUid`, `CARD_USAGE_HURDLE_*`, `INOUTCOME.paid` | High |
| **Transaction Tags** | `TAG` + `TX_TAG` (many-to-many tags on transactions, e.g. `Prepayment`, `Exception`) | Low–Medium |
| **Photo / Receipt Attachments** | `PHOTO` (`txUid`, `FILE_PATH`, `FILE_SIZE`, `ORG_FILE_NAME` checksum) | Medium (Android storage + backup size implications) |
| **Standalone Notes / Memos** | `MEMO` (`title`, `content`, `memoDate`, `pinned`, `color`) | Low |
| **SMS / Notification Auto-Parsing** | `SMS_RAW_READ`, `MESSAGEMACRO2`, `ASSETS.APP_PACKAGE` / `SMS_TEL` / `SMS_STRING` | High (Android permissions + Play Store policy) |
| **Geolocation on Transactions** | `INOUTCOME.lat`, `lng`, `gstd` | Low (privacy/permission cost) |
| **Financial Period Customization** | `ZETC.start_day` (custom month start day, e.g. payday 25th), `week_start_day`, `carry_over` | Medium |
| **Transfer Fees** | `INOUTCOME.txUidFee` (links a fee expense row to a transfer) | Low–Medium |
| **Cloud Sync Metadata** | `isSynced`, `syncTime`, `syncVersion` on every table | N/A (Dompet `v2.0.0` is intentionally offline-only) |

---

## 4. Architectural Differences Worth Addressing

1. **Double-Row vs. Single-Row Transfers:**
   - *Money Manager:* Stores every transfer as **two** `INOUTCOME` rows (`DO_TYPE = '3'` out + `DO_TYPE = '4'` in) linked by `txUidTrans`. This simplifies per-account ledger queries (`WHERE assetUid = ?`) and supports cross-currency transfers, at the cost of 2x row count and potential orphan risk.
   - *Dompet:* Stores **one** `Transaction` row (`type: "transfer"`, `wallet_id`, `to_wallet_id`). Cleaner, atomic, and half the storage — worth keeping.
2. **Stored vs. Derived Opening Balance:**
   - *Money Manager:* `ASSETS` has no `balance` column; initial balances and reconciliations are recorded as `DO_TYPE = '7'/'8'` adjustment rows.
   - *Dompet:* Stores `opening_balance` (and `native_opening_balance` for foreign wallets) on `WalletRecord` and computes `balance = opening_balance + Σ(transactions)`. **Updated in `v2.1.0`:** Post-creation balance edits now record dated `exclude_from_stats: true` adjustment transactions so balances keep an audit trail.
3. **Referential Integrity:**
   - *Money Manager:* Zero SQLite `FOREIGN KEY` constraints; relies on soft-deletes (`IS_DEL`, `C_IS_DEL`) so historical transactions never lose their category/account names.
   - *Dompet:* Hard-deletes rows from IndexedDB (`deleteCategory` sets `category_id = null` or reassigns). **Updated in `v2.1.0`:** `deleteWallet` now preserves transfers touching the deleted wallet as standalone `exclude_from_stats` entries on the surviving wallet so surviving balances never drift.
4. **Numeric Storage:**
   - *Money Manager:* Stores `ZMONEY` and `ZDATE` as `VARCHAR`/`TEXT` strings alongside `AMOUNT_ACCOUNT REAL`.
   - *Dompet:* Stores `amount` as rounded `number` (`roundMoney`) and `date` as `YYYY-MM-DD` `string` — faster and cleaner in JS/IndexedDB.

---

## 5. Potential Improvements to Dompet's Data Model & Calculation Logic

1. **[Implemented in `v2.1.0`] Balance Adjustments (`exclude_from_stats` flag):** Wallet reconciliations and CSV `"Balance Adjustment"` rows are flagged `exclude_from_stats: true`, preserving an audit trail without distorting Dashboard Monthly Income/Expense & Savings Rate.
2. **[Implemented in `v2.1.0`] Wallet `order_seq` Field & Hold-to-Drag UI:** Added `order_seq` on `WalletRecord` with animated hold-to-shake drag reordering on the Wallets page.
3. **[Implemented in `v2.1.0`] Default Monthly Budgets & Overall Cap:** Added `month = "default"` recurring templates (overridable per `YYYY-MM`) and `category_id = "__total__"` Overall Monthly Cap.
4. **[Implemented in `v2.1.0`] Transfer-Safe Wallet Deletion, `sumMoney` Rounding & Multi-Currency Sub-Currencies:** Added transfer preservation on wallet delete, `sumMoney()` across all views, and `/settings/sub-currencies` with live foreign-wallet Net Worth conversion.
5. **[Deferred] Custom Month Start Day (`start_day`):** Supporting a configurable billing/payday cycle start day (1–28) in `Settings` (deferred in Decision Backlog).
6. **[Planned for SQLite 3 Milestone] Direct `.mmbak` Import Support:** Planned alongside migrating `src/lib/db.ts` from Dexie/IndexedDB to SQLite 3.
