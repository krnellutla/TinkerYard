# TallyBack Mobile — Local App Store & Play Store Release Runbook (Zero EAS)

TallyBack builds and packages native iOS (`.xcarchive` / `.ipa`) and Android (`.aab` / `.apk`) store releases **100% locally on your Mac** using Xcode and Gradle — with **zero EAS Cloud / `expo.dev` account or build quota limits**.

Canonical mobile API host: **`https://www.tinkeryard.dev`** (`tinkeryard.dev` redirects to `www`, so mobile requests target `www.tinkeryard.dev` directly to avoid cross-host auth header strips).

---

## 1. Accounts & Store Compliance

| Requirement | Cost / Notes | Used For |
| :--- | :--- | :--- |
| **Apple Developer Program** | \$99 / year | Signing iOS releases, TestFlight, and App Store review (`dev.tinkeryard.app`) |
| **Google Play Console** | \$25 one-time | Uploading signed `.aab` bundles to Internal Testing / Closed Testing / Production (`dev.tinkeryard.tallyback`) |
| **Public Privacy Policy URL** | Already built in Next.js | [`https://www.tinkeryard.dev/privacy`](../app/privacy/page.tsx) (ensure your web repo is deployed so this route is live) |
| **Public Terms of Use URL** | Already built in Next.js | [`https://www.tinkeryard.dev/terms`](../app/terms/page.tsx) (Apple Standard EULA + ledger/beta disclosures) |

### Store Compliance Pre-Configured
- **Store Listing Copy & Screenshots:** Complete App Store Connect / Play Store copy, keywords, review notes, 6.3" (`1206 × 2622`, *iPhone with Dynamic Island medium display*) PNGs in [`mobile/store-assets/ios-6.3/`](../mobile/store-assets/ios-6.3), and 6.9" (`1290 × 2796`) PNGs in [`mobile/store-assets/ios-6.9/`](../mobile/store-assets/ios-6.9) (regenerated via [`mobile/scripts/generate-store-screenshots.mjs`](../mobile/scripts/generate-store-screenshots.mjs)); see [`docs/09-APP-STORE-LISTING-METADATA.md`](09-APP-STORE-LISTING-METADATA.md).
- **App Icons & Splash:** `1024×1024` iOS `icon.png`, Android safe-padded `adaptive-icon.png`, and `splash-icon.png` in [`mobile/assets/`](../mobile/assets).
- **iPhone-Focused v1.0:** `ios.supportsTablet: false` in [`mobile/app.json`](../mobile/app.json) prevents unverified iPad layouts during Beta Review.
- **Apple Privacy Manifest (`ITMS-91053`):** `ios.privacyManifests` in [`mobile/app.json`](../mobile/app.json) declares `NSPrivacyTracking: false`, Email Address collection, and `NSPrivacyAccessedAPICategoryUserDefaults` (`CA92.1`).
- **Apple Export Compliance:** `ios.infoPlist.ITSAppUsesNonExemptEncryption = false` avoids manual encryption prompts on every TestFlight upload.
- **In-App Legal & Beta Feedback:** [`AccountSheet.tsx`](../mobile/src/components/AccountSheet.tsx) links directly to `https://www.tinkeryard.dev/privacy` and `https://www.tinkeryard.dev/terms`, shows the app version/build footer, and includes **Send Beta Feedback / Report Bug** wired to `POST /api/feedback`.

---

## 2. One-Time Local Toolchain Setup

Install **CocoaPods** (required by `xcodebuild` for React Native native pods) and **OpenJDK 17** (required by Android Gradle 8.x — Android Studio's bundled JBR 25 is incompatible) via Homebrew (or user-space Temurin OpenJDK 17 at `~/.local/jdks/temurin-17/Contents/Home`, which the build scripts auto-discover without `sudo`):

```bash
brew install cocoapods openjdk@17
```

Install required Android SDK packages for Expo SDK 53 / RN 0.79 (`newArchEnabled: true`) via **Android Studio → Settings → Languages & Frameworks → Android SDK**:
- **SDK Platforms:** Android 15.0 (`platforms;android-35`)
- **SDK Tools:** Android SDK Build-Tools `35.0.0`, NDK (Side by side) `27.1.12297006`, CMake `3.22.1`, Android SDK Command-line Tools

Check everything at any time:
```bash
cd mobile
npm run release:doctor
```

Sign into your Apple Developer account in **Xcode → Settings → Accounts → Manage Certificates** (Apple Distribution certificate), then generate your local Play Store upload keystore (`.jks`) and iOS `ExportOptions.plist` template once:
```bash
cd mobile
npm run release:setup-signing
```
- Creates git-ignored `mobile/credentials/android/upload-keystore.jks` + `keystore.properties` and prints the Upload Key **SHA-256** fingerprint (**back this folder up in a password manager — Google Play rejects updates signed with a different key**).
- Creates git-ignored `mobile/credentials/ios/ExportOptions.plist`. Edit `YOUR_APPLE_TEAM_ID` with your 10-character Apple Developer Team ID to enable automated `.xcarchive` and `.ipa` signing.

---

## 3. Automated Local Build Commands

All build outputs are written to git-ignored `mobile/builds/`:

```bash
cd mobile

# 1. Bump build numbers locally in lockstep across app.json + package.json
npm run release:bump              # increments ios.buildNumber (+1) and android.versionCode (+1)
# Or bump semver too:
npm run release:bump -- patch     # e.g. 1.0.0 -> 1.0.1 + increments buildNumber & versionCode

# 2. Build for Apple TestFlight / App Store (.xcarchive + .ipa)
npm run build:ios                 # supports -- --clean, --open (Xcode Organizer), --upload (ASC API key)
npm run build:ios:sim             # unsigned Release .app for iOS Simulator verification

# 3. Build for Google Play Store (signed .aab) or direct APK
npm run build:android             # signed mobile/builds/TallyBack-v<ver>-c<code>.aab (fails fast without keystore)
npm run build:android:apk         # signed APK (pass `-- --debug-sign` only for local dev installs without keystore)

# 4. Build BOTH iOS and Android sequentially
npm run build:all -- --clean      # forwards --clean to both; --upload / --open apply to iOS
```

*(Builds embed `EXPO_PUBLIC_API_URL=https://www.tinkeryard.dev` by default. Override inline when building against staging: `EXPO_PUBLIC_API_URL=https://staging.example.com npm run build:all -- --clean`. `build-ios.sh` also automatically patches React Native 0.79's `fmt` CocoaPod after `pod install` for Xcode 26 Clang `consteval` compatibility.)*

To automate TestFlight uploads via `--upload`:
```bash
ASC_KEY_ID=<KeyID> ASC_ISSUER_ID=<IssuerUUID> npm run build:ios -- --clean --upload
```
*(Place `AuthKey_<KeyID>.p8` in `~/.appstoreconnect/private_keys/`.)*

---

## 4. Friends & Family (F&F) Rollout Plan (Before Public Launch)

### Wave 0 — Internal Smoke Test (Days 0–2, 3–5 Devices)
1. **Provision & Allowlist:**
   - Create `TallyBack` in App Store Connect (`dev.tinkeryard.app`) and Google Play Console (`dev.tinkeryard.tallyback`).
   - Ensure `https://www.tinkeryard.dev/privacy` is live (`200 OK`) and Resend SPF/DKIM/DMARC records pass for `tinkeryard.dev`.
   - Allowlist Wave 0 tester emails in `/admin` (`apps: ["tallyback"]`).
2. **Build & Tag:**
   ```bash
   cd mobile && npm run build:all -- --clean
   git tag mobile-v1.0.0-b1
   ```
3. **Upload Wave 0:**
   - **iOS:** Upload `TallyBack-v1.0.0-b1.ipa` via `--upload`, **Transporter**, or Xcode Organizer to **TestFlight → Internal Testing** (no Beta App Review required; installs in ~10 minutes).
   - **Android:** Upload `TallyBack-v1.0.0-c1.aab` to **Play Console → Testing → Internal testing** (near-instant).
4. **Universal Links / App Links Setup (After First Play Upload):**
   - Copy your Apple Team ID and Google Play's **App Signing Key SHA-256** (*Play Console → Setup → App signing*) plus your local upload key SHA-256.
   - Publish `apple-app-site-association` and `assetlinks.json` under `/.well-known/` serving `200 OK` (`application/json`, zero redirects) on `www.tinkeryard.dev` and `tinkeryard.dev`.

### Wave 1 — Friends & Family Beta Soak (Days 3–17+, 25–50 Testers)
> **Critical Google Play Policy Gate:** Personal Play Console accounts created after Nov 2023 must complete a **Closed Test with at least 12 testers opted-in continuously for 14 days** before applying for Production access. Internal Testing days do **not** count — promote Wave 0 directly to Closed Testing!

1. **Android Closed Testing:** Promote the verified Internal `.aab` to **Testing → Closed testing**, invite **16–20 Android testers** (safety buffer over 12), and ensure they click the opt-in link and install from Google Play (never sideload `.apk`s for F&F).
2. **iOS External TestFlight:** Create a *"Friends & Family"* External Group, paste notes from [`mobile/CHANGELOG.md`](../mobile/CHANGELOG.md) into **"What to Test"**, and submit `1.0.0 (1)` for the one-time **Beta App Review** (~24–48h; include note about the built-in zero-login Offline Bangkok Demo).
3. **Weekly Drops:** Keep marketing version at `1.0.0` during F&F and increment build numbers (`npm run release:bump`) so iOS updates avoid re-review and Google Play sees active beta iterations.

### Live F&F Testing via Expo Go (`npm run tunnel`)
While Play Console physical-device verification or App Store Connect setup is pending, remote friends & family can test live via **Expo Go (SDK 53)** against production `https://www.tinkeryard.dev`:
```bash
cd mobile
npm run tunnel
```
Share the printed `exp://...exp.direct` URL or QR code. Testers must use an Expo Go client compatible with **SDK 53**, and your Mac must stay awake running `npm run tunnel` while testers connect.

---

## 5. Rollback & Public Launch Promotion

### Emergency Rollback
- **Stop new installs (< 10 min):** Click **Expire Build** in TestFlight / **Halt rollout** in Play Console.
- **Forward hotfix (< 30 min):** Revert on `main`, run `npm run release:bump`, run `npm run build:all -- --clean`, and upload `bN+1`/`cN+1` (neither store allows downgrading build numbers). Server-side issues can be reverted immediately via Vercel Instant Rollback.

### Public Store Exit Checklist (After 14-Day F&F Soak)
- **Stability & Reliability:** ≥ 99.5% crash-free sessions, 0 open P0/P1 bugs, < 0.5% API 5xx rate, ≥ 98% OTP inbox delivery (< 30s).
- **Ledger Integrity:** 0 balance/debt discrepancies across ≥ 5 real trips and ≥ 50 expenses.
- **Store Compliance:** In-app account deletion (`DELETE /api/account`, Apple Guideline 5.1.1(v)), verified `.well-known` AASA/`assetlinks.json`, Play Data Safety & Apple App Privacy forms complete, and automated DB backup restore drill passed.
