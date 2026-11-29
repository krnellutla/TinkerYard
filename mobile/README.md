# TallyBack Mobile (iOS & Android — Expo SDK 53)

Isolated React Native / Expo Router build folder for **TallyBack**, sharing zero-DOM deterministic TypeScript engines directly from `../Tallyback/src/split/lib/*` (`split.ts`, `balances.ts`, `money.ts`, `analytics.ts`, `trip.ts`, `types.ts`) without impacting root Next.js web builds.

## Highlights
- **Split-First 3-Tab Shell (Default, `ENABLE_BILL_SCAN = false`):** `Groups`, `Friends`, `Activity` with top-right Account & Settings sheet (and `__DEV__`-only toggle for previewing Bills mode).
- **Reversible Icon-Only `Bills + Split` Mode (`__DEV__` toggle):** Switches to compact icon-only 2-tab bar (`Bills` | `Split`), icon-only Split sub-nav, and icon-only Camera FAB for maximum reading space.
- **Dedicated `Totals` vs. `Trip` Analytics Tabs:** `Totals` renders 3 KPI tiles + Category Donut + Member Paid vs. Fair Share; `Trip` renders Bangkok Trip header + Per-person/Daily burn + SGD/THB Currency Exposure + Daily & Cumulative Spend SVG chart.
- **Dual Mode:** Instant **Offline 5-Friend Bangkok Demo (`SGD ↔ THB`)** (with 3 thermal SVG receipts, non-drinker `🍺` exclusion, multi-payer checkout, AsyncStorage persistence, and 14-day auto-removal) + **Live Better Auth Email OTP (`bearer()` token)** sync against `https://www.tinkeryard.dev` (canonical host) or a local Next.js server.
- **Beta Diagnostics & Resilience:** Root `ErrorBoundary` recovery screen, 15s request timeouts + `401` session expiry recovery, Expo Router `/tallyback` deep-link mapping (`+native-intent.tsx`), and **Send Beta Feedback / Report Bug** (`POST /api/feedback`).

## Quickstart
```bash
cd mobile
npm install
npm run typecheck
npm start         # Scan QR on the same Wi-Fi in Expo Go
npm run tunnel    # Live Expo Go tunnel against https://www.tinkeryard.dev for remote F&F testers
npm run web       # Instant browser preview (no simulator required)
```

## Local Production Builds (Zero EAS)
Build iOS `.xcarchive`/`.ipa` and Google Play `.aab` bundles directly on your Mac with Xcode and Gradle:
```bash
cd mobile
npm run release:doctor         # Check Xcode, CocoaPods, JDK 17/21, Android API 35/NDK, and signing keys
npm run release:setup-signing  # One-time Play Store keystore (.jks) & iOS ExportOptions.plist
npm run release:bump           # Increment ios.buildNumber and android.versionCode across app.json + package.json
npm run build:ios              # Archive & export iOS App Store build (supports --clean, --open, --upload)
npm run build:android          # Assemble signed Google Play .aab (--apk --debug-sign for local unsigned APK)
npm run build:all -- --clean   # Clean-prebuild & assemble both iOS & Android sequentially
```
See [`../docs/08-MOBILE-STORE-RELEASE.md`](../docs/08-MOBILE-STORE-RELEASE.md) for the Friends & Family rollout plan and App Store Connect / Google Play upload guide.

## Troubleshooting iOS Simulator & Android Emulator

### 1. Instant Preview (No Simulator Required)
- **Browser Preview:** Run `npm run web` inside `mobile/` to inspect the Expo Router mobile app immediately in Chrome/Safari.
- **Physical Phone:** Run `npm start` inside `mobile/` and scan the QR code using the **Expo Go** app.

### 2. Fix `No iOS devices available in Simulator.app`
Xcode is installed, but no iOS Simulator runtime is currently downloaded for it:
```bash
# Optional: remove old unavailable iOS 13/14 simulator entries
xcrun simctl delete unavailable

# Download & install the iOS Simulator runtime for Xcode (~8 GB)
xcodebuild -downloadPlatform iOS
```
*(Or open **Xcode → Settings → Components** and download the iOS Simulator runtime, then run `npm run ios`.)*

If you hit `xcrun simctl openurl ... exited with non-zero code: 60` (`Operation timed out`):
- Wait until the Simulator finishes booting to the home screen, then run `npm run ios` (configured with `--localhost` so the simulator connects over `127.0.0.1:8081` without LAN delays).
- If it persists after a fresh runtime install, open **Expo Go** once on the simulator or restart it with `xcrun simctl shutdown booted && xcrun simctl boot "iPhone 17 Pro"`.

### 3. Fix `No Android connected device found`
The Android SDK is located at `$HOME/Library/Android/sdk` (with `Pixel_2_API_24`), and `npm run android` now automatically exports `ANDROID_HOME` and adds `emulator` and `platform-tools` to `PATH`.

To make `adb` and `emulator` available in every terminal session, add these lines to `~/.zshrc`:
```zsh
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$PATH"
```
> **Tip:** For modern Android testing, consider creating an **API 34 or API 35** x86_64 AVD in Android Studio's **Device Manager**.
