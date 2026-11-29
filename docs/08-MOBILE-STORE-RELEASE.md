# TallyBack Mobile — Local App Store & Play Store Release Runbook (Zero EAS)

TallyBack builds and packages native iOS (`.xcarchive` / `.ipa`) and Android (`.aab` / `.apk`) store releases **100% locally on your Mac** using Xcode and Gradle — with **zero EAS Cloud / `expo.dev` account or build quota limits**.

---

## 1. Accounts & Store Compliance

| Requirement | Cost / Notes | Used For |
| :--- | :--- | :--- |
| **Apple Developer Program** | \$99 / year | Signing iOS releases, TestFlight, and App Store review (`dev.tinkeryard.tallyback`) |
| **Google Play Console** | \$25 one-time | Uploading signed `.aab` bundles to Internal Testing / Closed Testing / Production (`dev.tinkeryard.tallyback`) |
| **Public Privacy Policy URL** | Already built in Next.js | [`https://tinkeryard.dev/privacy`](../app/privacy/page.tsx) (ensure your web repo is deployed so this route is live) |

### Store Compliance Pre-Configured
- **App Icons & Splash:** `1024×1024` iOS `icon.png`, Android safe-padded `adaptive-icon.png`, and `splash-icon.png` in [`mobile/assets/`](../mobile/assets).
- **Apple Privacy Manifest (`ITMS-91053`):** `ios.privacyManifests` in [`mobile/app.json`](../mobile/app.json) declares `NSPrivacyTracking: false`, Email Address collection, and `NSPrivacyAccessedAPICategoryUserDefaults` (`CA92.1`).
- **Apple Export Compliance:** `ios.infoPlist.ITSAppUsesNonExemptEncryption = false` avoids manual encryption prompts on every TestFlight upload.
- **In-App Privacy & Data Deletion Link:** [`AccountSheet.tsx`](../mobile/src/components/AccountSheet.tsx) links directly to `https://tinkeryard.dev/privacy`.

---

## 2. One-Time Local Toolchain Setup

Install **CocoaPods** (required by `xcodebuild` for React Native native pods) and **OpenJDK 17** (required by Android Gradle 8.x) via Homebrew:

```bash
brew install cocoapods openjdk@17
```

Check everything at any time:
```bash
cd mobile
npm run release:doctor
```

Generate your local Play Store upload keystore (`.jks`) and iOS `ExportOptions.plist` template once:
```bash
cd mobile
npm run release:setup-signing
```
- Creates git-ignored `mobile/credentials/android/upload-keystore.jks` + `keystore.properties` (**back this folder up in a password manager — Google Play rejects updates signed with a different key**).
- Creates git-ignored `mobile/credentials/ios/ExportOptions.plist`. Edit `YOUR_APPLE_TEAM_ID` with your 10-character Apple Developer Team ID if you want automated `.ipa` export from the CLI.

---

## 3. Automated Local Build Commands

All build outputs are written to git-ignored `mobile/builds/`:

```bash
cd mobile

# 1. Bump build numbers locally before each store upload
npm run release:bump              # increments ios.buildNumber (+1) and android.versionCode (+1)
# Or bump semver too:
npm run release:bump -- patch     # e.g. 1.0.0 -> 1.0.1 + increments buildNumber & versionCode

# 2. Build for Apple App Store (.xcarchive + .ipa when Team ID is set)
npm run build:ios                 # add `-- --open` to open Xcode Organizer automatically
npm run build:ios:sim             # unsigned Release .app for iOS Simulator verification

# 3. Build for Google Play Store (signed .aab) or direct APK
npm run build:android             # produces mobile/builds/TallyBack-v<ver>-c<code>.aab
npm run build:android:apk         # produces direct-install mobile/builds/TallyBack-v<ver>-c<code>.apk

# 4. Build BOTH iOS and Android sequentially
npm run build:all
```

*(Note: Builds embed `EXPO_PUBLIC_API_URL=https://tinkeryard.dev` by default. Override inline when building against staging: `EXPO_PUBLIC_API_URL=https://staging.example.com npm run build:all`.)*

---

## 4. Submitting to Apple TestFlight & App Store (iOS)

1. In [appstoreconnect.apple.com](https://appstoreconnect.apple.com) → **My Apps** → **`+` New App**, create **TallyBack** with Bundle ID `dev.tinkeryard.tallyback`.
2. Build locally:
   ```bash
   cd mobile && npm run build:ios
   ```
3. Upload cleanly:
   - **If `.ipa` was exported (`mobile/builds/TallyBack-*.ipa`):** Open Apple's free **Transporter** app (Mac App Store), drop in the `.ipa`, and click **Deliver**.
   - **If using Xcode UI:** Run `open mobile/builds/TallyBack-*.xcarchive` to open **Xcode Organizer** → **Distribute App → App Store Connect**.
4. **App Store Connect Review Metadata:**
   - **Privacy Policy URL:** `https://tinkeryard.dev/privacy`
   - **Support URL:** `https://tinkeryard.dev/privacy#support`
   - **App Review Notes:** Explain that TallyBack includes a built-in zero-login **Offline Bangkok Demo** (5 members, `SGD ↔ THB` FX, itemized receipts, analytics charts) testable immediately without sign-in; live sync uses invite-only Email OTP/Passkey.

---

## 5. Submitting to Google Play Console (Android)

1. Build locally:
   ```bash
   cd mobile && npm run build:android
   ```
2. Open [play.google.com/console](https://play.google.com/console) → **Create app** (`TallyBack`, App, Free).
3. Complete the **Privacy Policy** (`https://tinkeryard.dev/privacy`), **App Access** (mention Offline Bangkok Demo), and **Data Safety** (Email address for App functionality & Account management; encrypted in transit; deletion at `https://tinkeryard.dev/privacy#deletion`; zero tracking) forms.
4. Go to **Testing → Internal testing → Create new release**, upload `mobile/builds/TallyBack-v*-c*.aab`, and roll out to testers (then promote to Closed Testing → Production).
