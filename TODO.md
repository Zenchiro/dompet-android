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

## Remaining
- [ ] Test APK on phone (offline usage, export share to Drive, JSON restore, CSV import, hardware back button, status bar spacing)

## Future Enhancements (Post-v2.0.0)
- [ ] Optional automatic daily local backup (`Documents/Dompet/auto/`, keeping last 7)
- [ ] Optional password-encrypted JSON backups
- [ ] Google Play Store AAB build (`gradlew.bat bundleRelease`)
