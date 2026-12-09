# Dompet — Requirements & Build Setup

This document lists the system tools, SDKs, npm packages, and signing configuration required to develop, test, and build the **Dompet** offline Android APK (`com.dompet.app`).

---

## 1. System & Toolchain Requirements

- **Operating System:** Windows 10/11 (PowerShell 5.1+: use `npm.cmd` and `npx.cmd` if PowerShell script execution policy blocks `.ps1` shims).
- **Node.js:** `v26.12.1` (LTS/Current; `node --test` is used for unit tests).
- **npm:** `11.20.0`
- **Android Studio & Android SDK:**
  - Installed at `C:\Program Files\Android\Android Studio`
  - SDK location: `%LOCALAPPDATA%\Android\Sdk`
  - Installed SDK Platforms: `android-35`, `android-37.0`
  - Installed Build Tools: `34.0.0`, `36.0.0`
- **Java Development Kit (JDK):**
  - Android Studio's bundled JBR (`C:\Program Files\Android\Android Studio\jbr`) provides OpenJDK 25.0.4.
  - *Note:* If Gradle / AGP rejects JDK 25 during the Android build, install **Eclipse Temurin 21** (`winget install EclipseAdoptium.Temurin.21.JDK`) and point `JAVA_HOME` to it.

### Environment Variables (for Android CLI builds)
Set these in your shell (or System Environment Variables) before running Gradle / Capacitor Android commands:

```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:Path"
```

---

## 2. Application Dependencies (`package.json`)

### Production
- `next` (`16.5.0`) — Static export (`output: "export"`)
- `react` (`19.3.1`), `react-dom` (`19.3.1`)
- `dexie` (`^4.4.7`) — IndexedDB wrapper for per-record offline persistence
- `lucide-react` (`^1.88.0`) — Icons
- `@capacitor/core` (`^9.1.1`)
- `@capacitor/android` (`^9.1.1`)
- `@capacitor/app` (`^9.0.2`) — Hardware back button handling
- `@capacitor/filesystem` (`^9.0.0`) — Writing JSON/CSV backups to `Documents/Dompet/`
- `@capacitor/share` (`^9.0.2`) — Native Android Share Sheet for backups
- `@capacitor/status-bar` (`^9.0.2`) — Dark status bar styling (`#090d16`)

### Development
- `@capacitor/cli` (`^9.1.1`)
- `tailwindcss` (`4.3.3`), `@tailwindcss/turbopack` (`4.3.3`)
- `typescript` (`^5`), `@types/node`, `@types/react`, `@types/react-dom`
- `eslint`, `eslint-config-next` (`16.5.0`)

---

## 3. Release Signing Keystore

Release APKs are signed using a local keystore **excluded from git**:

- **Keystore file:** `android/keystore/dompet-release.jks`
- **Properties file:** `android/keystore.properties` (contains `storeFile`, `storePassword`, `keyAlias`, `keyPassword`)
- **Key alias:** `dompet`

> **Important:** Back up `android/keystore/dompet-release.jks` and `android/keystore.properties` in a safe place outside this repository. Losing the keystore means future APK updates cannot be installed over an existing installation.

---

## 4. Common Commands

```powershell
# Install dependencies
npm.cmd install

# Browser development (uses browser IndexedDB)
npm.cmd run dev

# Unit tests, lint, typecheck, and static web export (outputs to out/)
npm.cmd test
npm.cmd run lint
npx.cmd tsc --noEmit
npm.cmd run build

# Sync static web assets to Android project
npm.cmd run cap:sync

# Build signed release APK (outputs to android/app/build/outputs/apk/release/app-release.apk)
npm.cmd run apk:release
```
