# Dompet v2.0.0 — Migration & Release TODO

## Completed
- [x] Interview & implementation plan approved (`feature/android-offline` branch)
- [x] Capture baseline mobile UI screenshots for visual parity comparison
- [x] Uninstall Supabase packages (`@supabase/ssr`, `@supabase/supabase-js`)
- [x] Install Capacitor 9, plugins (`app`, `filesystem`, `share`, `status-bar`), `dexie`, and `@capacitor/assets`
- [x] Configure `next.config.ts` (`output: "export"`, `trailingSlash: true`, `images.unoptimized: true`), `capacitor.config.ts`, `package.json`, `.gitignore`
- [x] Create `REQUIREMENTS.md` and `TODO.md`
- [x] Design slim local v2 types (`src/lib/types.ts`), pure math (`src/lib/finance-math.ts`), backup/seed (`src/lib/backup.ts`), IndexedDB store (`src/lib/db.ts`), and native file helper (`src/lib/native-files.ts`)
- [x] Remove Supabase, Vercel, and PWA files (`proxy.ts`, `src/lib/supabase/`, `login/`, `auth/`, `supabase/`, `.env*`, `manifest.ts`, `sw.js`, template SVGs, `demo-data.ts`)
- [x] Rewrite `src/components/finance-provider.tsx` for IndexedDB + derived balances + replace-all JSON restore
- [x] Add `src/components/native-bridge.tsx` (hardware back button + dark status bar)
- [x] Update UI (`app-shell.tsx`, `settings/page.tsx`, `layout.tsx`, `page.tsx`) while keeping UI/UX identical
- [x] Write unit tests (`src/lib/__tests__/finance.test.ts`) and verify `test`, `tsc --noEmit`, `lint`, `build`, and browser UI parity
- [x] Generate Android project (`cap add android`), icons/splash (`@capacitor/assets`), portrait manifest, `build.gradle` release signing config, and release keystore (`android/keystore/dompet-release.jks`)
- [x] Build signed release APK (`v2.0.0`), verify signature with `apksigner`, and move build outputs to `d:\Project\App\Dompet`
- [x] Fix Android status bar inset overlap by removing `viewportFit: "cover"` and setting `android:windowBackground` in `styles.xml`
- [x] Clean up PWA/web leftovers (`favicon.ico`, `logo.svg`, `allowedDevOrigins`, `next start`, `@capacitor/assets`, landscape splash drawables, build caches)
- [x] Update documentation (`DECISIONS.md`, `README.md`, `CHANGELOG.md`, `src/lib/changelog.ts`, `AGENTS.md`, `REQUIREMENTS.md`, `TODO.md`)
- [x] Implement `v2.1.0` Decision Backlog rework (`1.1` balance adjustments, `1.2` transfer-safe delete, `1.3` `sumMoney`, `2.1` default budgets, `2.2` overall monthly cap, `3.1` wallet `order_seq`, `4.2` manual foreign-currency wallets)

## UI / UX Improvements (From v2.1.0 Testing)
- [x] **Wallet Reorder UI:** Hold-to-shake drag reorder on Wallets page (`✓` Done FAB + `"Hold a wallet to reorder"` hint)
- [x] **Foreign-Currency & Sub Currency UX Redo:**
  - Show the selected wallet currency's symbol (e.g., `$`) automatically in the Wallet add/edit balance box and display foreign wallet balances natively (`$25.00`) with primary-currency equivalent (`≈ Rp 400.000`)
  - Added **Sub Currency** setting under **Primary Currency** (`/settings/sub-currencies`) with `+` button, auto-detected foreign currencies, `{foreign} 1 = {main} {nominal}` cards, and built-in `AmountKeypadSheet` numpad rate editor
  - Transaction modal enters foreign currency on the keypad and auto-fills primary-currency equivalent (editable)

## Next Milestone (SQLite 3 Migration)
- [ ] Migrate `src/lib/db.ts` from Dexie/IndexedDB to SQLite 3 (`@capacitor-community/sqlite` + browser dev shim) and add direct `.mmbak` import (`1.5`)
- [ ] Rebuild & test signed APK (`npm.cmd run apk:release`) on phone

## Future Enhancements (Post-v2.0.0)
- [ ] In-app update check via GitHub Releases (`Zenchiro/dompet-android` `/releases/latest` in Settings → About Dompet, with APK download/install flow)
- [ ] Optional automatic daily local backup (`Documents/Dompet/auto/`, keeping last 7)
- [ ] Optional password-encrypted JSON backups
- [ ] Google Play Store AAB build (`gradlew.bat bundleRelease`)
