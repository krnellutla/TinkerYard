# TallyBack (iOS & Android) — Mobile Architecture & Screen Design Plan

> [!IMPORTANT]
> **Approved Mobile Scope (Split-First Default + Reversible Bills Flag):**
> 1. **No Review Scout:** Review Scout is excluded from the mobile app. The app is 100% dedicated to **TallyBack**, backed by TinkerYard's passwordless Passkey/OTP auth and RBAC ([`Auth/`](../Auth)).
> 2. **Split-First Shipping Mode (`ENABLE_BILL_SCAN = false`):** Mobile ships in **Split-First** mode with a **3-tab thumb-zone bottom bar (`🤝 Groups` | `👥 Friends` | `⚡ Activity`)**, emphasizing group expense splitting, multi-currency trips (`SGD ↔ THB`), itemized receipt allocation (with non-drinker `🍺` exclusion), and visual analytics.
> 3. **Reversible `Bills` Module (`ENABLE_BILL_SCAN = true`):** All receipt-auditing & dispute flows (`Bills`) remain intact behind `ENABLE_BILL_SCAN`. Flipping the flag switches the shell to a compact **icon-only** 2-tab bar (Receipt / Split icons without text labels), an icon-only Split sub-nav bar, and an icon-only Camera FAB to maximize vertical reading space without rewriting backend or shared logic.
> 4. **Isolated `mobile/` Build Folder:** The Expo SDK 53 app lives in a **separate top-level `mobile/` folder** with its own `package.json`, `tsconfig.json`, `app.json`, and local `scripts/` (`xcodebuild` + Gradle) so mobile builds are 100% free and never affect root Next.js web builds or Vercel deployments.
>
> **Core Principle Preserved ("AI Reads, Code Decides"):** 100% of TallyBack's deterministic arithmetic, itemized receipt allocation, FX conversion, analytics aggregation, simplified debt resolution, bill tax validation, and RBAC policy live in pure, zero-DOM TypeScript modules ([`split.ts`](../Tallyback/src/split/lib/split.ts), [`balances.ts`](../Tallyback/src/split/lib/balances.ts), [`money.ts`](../Tallyback/src/split/lib/money.ts), [`analytics.ts`](../Tallyback/src/split/lib/analytics.ts), [`fromBill.ts`](../Tallyback/src/split/lib/fromBill.ts), [`checks.ts`](../Tallyback/src/lib/checks.ts), [`message.ts`](../Tallyback/src/lib/message.ts), [`policy.ts`](../Auth/src/policy.ts)). `mobile/` imports these exact files directly on-device so iOS, Android, and Web never drift by a single cent.

---

## Part 1: Product Decisions & Module Audit

### 1. Locked Design Decisions
| Decision | Choice | Rationale |
| :--- | :--- | :--- |
| **Primary Navigation (Default)** | **3-Tab Split-First Bar** (`🤝 Groups` \| `👥 Friends` \| `⚡ Activity`) | Matches `ENABLE_BILL_SCAN = false`. Eliminates both the TinkerYard app launcher and redundant nested segmented controls on the home screen. |
| **Flagged Navigation (`ENABLE_BILL_SCAN = true`)** | **Icon-Only 2-Tab Bar** (Receipt \| Split icons) + compact icon-only Split sub-nav & Camera FAB | Eliminates redundant text labels when both modules are active so bills, balances, and groups keep maximum reading space. |
| **Group Analytics Split** | **Dedicated `Trip` Tab (`C6`)** separate from **`Totals` (`C5`)** | `Totals` focuses on **spending & member fairness** (KPI tiles, Category Donut Ring, Paid vs. Fair Share). `Trip` focuses on **time & FX** (Trip banner, Daily & Cumulative Spend, SGD vs. THB Currency Exposure). |
| **Account & Admin** | **Top-Right `(K)` Avatar** → Native `AccountSheet` | Keeps bottom tabs clean while giving 1-tap access to Passkeys, Sign Out, and (for admins) the People dashboard. |
| **Mobile Codebase Isolation** | **Separate `mobile/` Folder** | Keeps React Native / Expo dependencies, Metro config, and local native build scripts completely decoupled from the Next.js App Router web app. |

### 2. Audit of Existing Web Modules → Native Mobile Upgrades
| Module | Current Web/PWA Implementation | Native Mobile Upgrade (`mobile/`) |
| :--- | :--- | :--- |
| **Auth & Access** ([`Auth/src/auth.ts`](../Auth/src/auth.ts), [`SignIn.tsx`](../Auth/src/ui/SignIn.tsx), [`Passkeys.tsx`](../Auth/src/ui/Passkeys.tsx)) | `better-auth` v1.7.10 with 6-digit Email OTP, Magic Link, WebAuthn Passkeys (`@better-auth/passkey`), and `can(access, { type: "app:use", app: "tallyback" })`. | Native iOS Passkeys (`ASAuthorizationController` + Associated Domains) and Android `CredentialManager` (`assetlinks.json`), plus 30-day session token in `expo-secure-store` (Keychain / Keystore). |
| **Split with Friends (Primary)** ([`Dashboard.tsx`](../Tallyback/src/split/ui/Dashboard.tsx), [`GroupView.tsx`](../Tallyback/src/split/ui/GroupView.tsx), [`EntryForms.tsx`](../Tallyback/src/split/ui/EntryForms.tsx), [`Trip.tsx`](../Tallyback/src/split/ui/Trip.tsx)) | Groups, Friends, Activity; 5 split modes (`equal`, `exact`, `percent`, `shares`, `itemized` + `🍺` non-drinker exclusion); multi-currency (`SGD ↔ THB` FX); multi-payer expenses; 1-tap Bangkok Demo (`POST /api/tallyback/demo`); SVG/photo `ReceiptViewer`; Simplify Debts; 1-tap WhatsApp tally; CSV export. | 3-tab bottom bar (`Groups \| Friends \| Activity`), gesture-driven `92%` detent bottom sheets, thumb-zone `+` icon-only primary FAB, pinch-to-zoom receipt viewer, push notifications for group activity, and native OS share sheet for WhatsApp/CSV. |
| **Analytics & Charts** ([`analytics.ts`](../Tallyback/src/split/lib/analytics.ts), [`Charts.tsx`](../Tallyback/src/split/ui/Charts.tsx)) | 4 zero-dependency SVG charts (`CategoryDonutChart`, `MemberPaidVsShareChart`, `DailySpendChart`, `CurrencyExposureCard`) fed by pure `analytics.ts` helpers. | Imports `analytics.ts` directly on-device and renders identical zero-dependency charts via `react-native-svg` across **`Totals` (`C5`)** and **`Trip` (`C6`)**. |
| **Bills Audit & Dispute (Flagged)** ([`Home.tsx`](../Tallyback/src/ui/Home.tsx), [`checks.ts`](../Tallyback/src/lib/checks.ts), [`message.ts`](../Tallyback/src/lib/message.ts)) | Dormant behind `ENABLE_BILL_SCAN = false`: receipt upload, bounding-box overlay (`box_2d`), live `runChecks()`, price history (`↺`), Audit Shield verified-vs-printed toggle, WhatsApp dispute message. | Deferred until `ENABLE_BILL_SCAN = true`; adds native document camera with auto-crop, haptic feedback on flagged bounding boxes, and OS Share Extension. |

---

## Part 2: Principal Mobile Architect's Plan (`mobile/` Separate Folder)

### 1. Dedicated `mobile/` Directory Structure
All React Native / Expo tooling is strictly isolated inside a dedicated **`mobile/`** folder at the repository root. Root `package.json`, `next.config.*`, and Vercel web builds do **not** install or compile anything inside `mobile/`.

```text
TinkerYard/
├── app/                     # Next.js 15 Web App & API routes (untouched by mobile builds)
├── Auth/                    # Shared pure TS policy/RBAC (policy.ts, owner.ts)
├── Tallyback/               # Shared pure TS financial/split/analytics/check engines
├── docs/                    # Documentation Bible (including this plan)
└── mobile/                  # <-- SEPARATE MOBILE BUILD FOLDER (Expo SDK 53)
    ├── app.json             # iOS bundleId, Android package, privacyManifests, icons, Deep Links
    ├── scripts/             # Local Xcode & Gradle release automation (doctor, setup-signing, bump, build-ios/android)
    ├── metro.config.js      # watchFolders: ['../Tallyback/src', '../Auth/src']
    ├── package.json         # Isolated Expo / RN / NativeWind / react-native-svg deps
    ├── tsconfig.json        # Path aliases: @tallyback/* -> ../Tallyback/src/*, @signin/* -> ../Auth/src/*
    ├── tailwind.config.js   # Warm Paper & Ink tokens synced with app/globals.css
    ├── src/
    │   ├── config/
    │   │   ├── flags.ts     # ENABLE_BILL_SCAN = false (mirrors Tallyback/src/ui/Home.tsx)
    │   │   └── api.ts       # HTTPS client + expo-secure-store session bearer/cookie adapter
    │   ├── storage/
    │   │   └── cache.ts     # Offline SQLite + MMKV read cache for groups/expenses/receipts
    │   └── components/
    │       ├── Charts.tsx   # react-native-svg ports of the 4 charts using @tallyback/split/lib/analytics
    │       ├── ReceiptModal.tsx
    │       └── AccountSheet.tsx
    └── app/                 # Expo Router file-based navigation
        ├── _layout.tsx      # Auth gate + Warm Paper/Dark Ink theme provider
        ├── sign-in.tsx      # A1/A2: Passkey + 6-digit Email OTP
        ├── (tabs)/
        │   ├── _layout.tsx  # 3-tab Split-First bar (or 2-tab Bills|Split when ENABLE_BILL_SCAN=true)
        │   ├── index.tsx    # C1: Groups (Hero balance + Groups list + 1-tap Bangkok Demo)
        │   ├── friends.tsx  # C1b: Cross-group friend standings
        │   ├── activity.tsx # C1c: Global group activity feed
        │   └── bills.tsx    # B1: Registered only when ENABLE_BILL_SCAN = true
        ├── group/
        │   └── [id].tsx     # C2/C4/C5/C6: Group Detail (Expenses | Balances | Totals | Trip)
        └── admin.tsx        # A5: Admin People dashboard (Admins only)
```

### 2. Shared Core & Backend Integration Architecture

```mermaid
flowchart TD
    subgraph Shared["Zero-DOM Pure TypeScript Core (Imported Directly by mobile/)"]
        P["@signin/{policy,owner}.ts"]
        S["@tallyback/split/lib/{split,balances,money,analytics,fromBill,demoData,types}.ts"]
        C["@tallyback/lib/{checks,message,money,taxRules,history,types}.ts (Flagged)"]
    end

    subgraph Backend["Existing Next.js 15 Backend (tinkeryard.dev)"]
        API_Auth["/api/auth/* · /api/access · /api/admin/people"]
        API_Split["/api/tallyback/{groups,activity,demo}"]
        API_Bills["/api/tallyback/{scan,check,message,sent,bills} (Flagged)"]
    end

    subgraph Mobile["Separate mobile/ Folder (iOS & Android via Expo SDK 53)"]
        Tabs["3-Tab Split-First Shell\n🤝 Groups · 👥 Friends · ⚡ Activity"]
        Group["Group Detail Stack\nExpenses · Balances · Totals · Trip"]
        Sheet_Acct["👤 Account & Passkeys Sheet\n(+ Admin Screen for Admins)"]
        Bills["🧾 Bills Module\n(Mounted when ENABLE_BILL_SCAN = true)"]
        SQLite["Offline Cache (expo-sqlite + MMKV)"]
    end

    Shared --> Tabs
    Shared --> Group
    Shared --> Sheet_Acct
    Shared -.->|"ENABLE_BILL_SCAN = true"| Bills
    Mobile <-->|"HTTPS + SecureStore Session"| Backend
    Mobile <--> SQLite
```

### 3. Mobile Auth, Passkeys & Deep Linking
- **Passkeys (`react-native-passkeys` + `@better-auth/passkey`)**:
  - Uses `rpID: "tinkeryard.dev"` from [`Auth/src/site.ts`](../Auth/src/site.ts).
  - **iOS**: `https://tinkeryard.dev/.well-known/apple-app-site-association` enables iCloud Keychain Passkeys (Face ID / Touch ID) shared seamlessly between Safari and the native iOS app.
  - **Android**: `https://tinkeryard.dev/.well-known/assetlinks.json` enables Google Password Manager Passkeys via Android `CredentialManager`.
- **Deep Links / Universal Links**:
  - `https://tinkeryard.dev/tallyback?tab=split&g=<groupId>` opens directly to `group/[id]` (`GroupDetailScreen`).
  - `https://tinkeryard.dev/tallyback` opens the **`🤝 Groups`** home tab (or **`🧾 Bills`** if `ENABLE_BILL_SCAN = true`).

---

## Part 3: Navigation Architecture & Design System

### 1. Split-First 3-Tab Navigation Hierarchy

```mermaid
flowchart LR
    Auth["🔐 Auth Gate\nPasskey / 6-Digit Email OTP"] --> Shell

    subgraph Shell["Main App Shell — Split-First (3 Bottom Tabs + Top Avatar)"]
        T1["🤝 Tab 1: Groups\n(Hero Balance + Groups + 1-Tap Bangkok Demo)"]
        T2["👥 Tab 2: Friends\n(Cross-Group Net Standings)"]
        T3["⚡ Tab 3: Activity\n(Recent Expenses & Payments)"]
        Avatar["👤 Top-Right Avatar\n(Passkeys, Sign Out, Admin)"]
    end

    T1 --> Grp["🏝️ Group Detail Screen\n(Push Stack — Hides Bottom Tabs)"]
    Grp --> Sub1["📋 Expenses\n(+ Add Expense FAB)"]
    Grp --> Sub2["⚖️ Balances\n(Simplify + WA Tally)"]
    Grp --> Sub3["🍩 Totals\n(KPIs + Donut + Paid vs Share)"]
    Grp --> Sub4["✈️ Trip\n(Daily Spend + SGD/THB Exposure)"]

    Sub1 --> Exp["➕ Add/Edit Expense Sheet\n(92% Detent · Itemized + 🍺 + FX)"]
    Exp --> Rcpt["🧾 Full-Screen Receipt Viewer\n(Pinch-to-Zoom SVG / Photo)"]
    Sub2 --> Pay["💸 Settle Up Sheet\n(PayNow / Payment Ref)"]
```

- **Why a 3-Tab Split-First Bottom Bar Works Best Today**:
  - **Zero Redundant Tabs**: `Groups`, `Friends`, and `Activity` live directly in the thumb zone, freeing vertical space above the fold for the hero net balance card and group cards.
  - **Dedicated `Trip` Sub-Tab Inside Groups**: Splitting analytics into **`Totals`** (category & member fairness) and **`Trip`** (daily timeline & multi-currency `SGD ↔ THB` FX exposure) keeps each view scannable on a `375pt` phone screen without infinite scrolling.
  - **Clean Stack Push**: Opening a group pushes onto the native stack and hides the bottom tab bar so the floating `+` icon FAB never collides with navigation tabs.

### 2. Design Tokens ("Warm Paper & Ink")
Synced directly from [`app/globals.css`](../app/globals.css):

| Token | Light Mode (Default) | Dark Mode (Adaptive) | Usage |
| :--- | :--- | :--- | :--- |
| `paper` | `#F6F4EF` | `#121110` | App canvas background |
| `card` | `#FFFFFF` | `#1C1B19` | Cards, inputs, list rows, bottom sheets |
| `ink` | `#1C1B19` | `#F6F4EF` | Primary text, primary buttons, hero balance cards (`#1C1B19` surface) |
| `muted` | `#6B675F` | `#9E998E` | Secondary text, dates, FX subtitles |
| `line` | `#E4E0D6` | `#2E2C28` | `1px` borders and dividers |
| `bad` / `bad-soft` | `#C2410C` / `#FFF1E8` | `#FB923C` / `#33160A` | "You owe", excluded badges, flagged bill boxes |
| `warn` / `warn-soft` | `#A16207` / `#FDF6DC` | `#FACC15` / `#2E2006` | Drinker/alcohol highlights, Fair Share bars, notes |
| `good` / `good-soft` | `#15803D` / `#EAF7EE` | `#4ADE80` / `#0B2916` | "Gets back", FX conversion pill, Paid bars, verified badges |
| `wa` | `#25D366` | `#22C55E` | WhatsApp settlement & dispute share buttons |

---

## Part 4: Complete Mobile Screen Specifications

### Module A: Onboarding, Auth & Account (5 Screens)
1. **A1. Sign-In Wall (`SignInWallScreen`)**: Checks `deviceHasPasskey()`. Offers 1-tap **`🔑 Sign in with Face ID Passkey`** (or Android Biometric) and **`Use an email code`**. Handles `Access Paused / Not on Invite List` states from [`Gate.tsx`](../Auth/src/ui/Gate.tsx). Signs straight into `Groups` (`C1`).
2. **A2. Email & 6-Digit OTP Screen (`OtpVerifyScreen`)**: Persists countdown (`10 min`) across backgrounding; supports native iOS/Android OTP keyboard autofill and magic link fallback.
3. **A3. Post-Login Passkey Prompt Sheet (`PasskeyPromptSheet`)**: Automatically prompts after email OTP sign-in when this device has no passkey registered.
4. **A4. Account & Passkeys Sheet (`AccountSheet`)**: Opened via the top-right `(K)` avatar. Displays email, role badge, registered passkeys (`Add` / `Remove`), **`🛡️ Admin dashboard`** (admins only), and **`Sign out`**.
5. **A5. Admin Dashboard Screen (`AdminScreen`, Admins Only)**: Push screen from `AccountSheet` with 4 KPI tiles (`People`, `Active admins`, `Signed up`, `Suspended`), `+ Add someone`, searchable People list with role/status toggles, and `Change log` ([`Admin.tsx`](../Auth/src/ui/Admin.tsx)).

---

### Module C (Primary): Split with Friends (9 Screens)

1. **C1. Split Dashboard — `Groups` / `Friends` / `Activity` Tabs (`SplitDashboard`)**:
   - **Top Header**: `🤝 TallyBack` + `"Split bills & trips fairly with friends."`, **`+ Group`** pill, and `(K)` Account avatar.
   - **Hero Dark Card (`#1C1B19`)**: Overall standing (`You are owed` / `You owe`) in `36pt` tabular numerals with owed vs. owe breakdown.
   - **`Groups` Tab**: Group cards displaying icon, member count, currency pair badge (`SGD ↔ THB` when trip/FX active), date range, receipt count (`🧾`), and your net standing. Includes the 1-tap **`✨ Load / Reset 5-friend Bangkok Demo (SGD ↔ THB)`** button (`POST /api/tallyback/demo`) in both empty and populated states.
   - **`Friends` Tab**: Cross-group standing per friend with per-group breakdown.
   - **`Activity` Tab**: Chronological feed of expenses, receipts, and PayNow/cash settlements across all groups.
   - **Bottom Bar**: 3-tab thumb bar (`🤝 Groups | 👥 Friends | ⚡ Activity`).

2. **C2. Group Detail — `Expenses` Sub-Tab (`GroupDetailScreen`)**:
   - Push screen (hides bottom tab bar).
   - **Header**: `← Groups`, group title (`🏝️ Bangkok Long Weekend 🇹🇭`), trip subtitle (`Nov 12–15 · 1 THB = 0.0385 SGD`), and `⋯` settings button.
   - **4-Segment Sub-Bar**: **`Expenses`** | **`Balances`** | **`Totals`** | **`Trip`**.
   - **Hero Balance Card**: Your net balance (`You owe S$50.74`), 5-member avatar stack (`YO`, `AI`, `LI`, `PR`, `KE`), and quick actions (`Pay Liam S$50.74`, `📊 Trip Analytics`).
   - **Day-Grouped Feed**: Expenses grouped by date (`Sun, 15 Nov`, `Sat, 14 Nov`, etc.) showing category icon, `🧾` receipt indicator, payer summary (`You paid ฿5,350 · S$205.98` or `2 payers · ฿6,200 · S$238.70`), and your lent/borrowed delta.
   - **Thumb-Zone FAB**: Compact **`+`** icon-only primary FAB (`48×48pt`) for unobstructed reading space (compact camera icon FAB appears beside it only when `ENABLE_BILL_SCAN = true`).

3. **C3. Add / Edit Expense Sheet & Itemized Split (`ExpenseFormSheet`)**:
   - Native bottom sheet (`92%` detent) with sticky **`Save · S$185.58 (฿4,820.35)`** footer above `.pb-safe`.
   - **Hero Dual-Currency Input**: Large tabular amount (`THB 4,820.35`) with live FX conversion pill (`1 THB = 0.0385 SGD → S$185.58`).
   - **Receipt Tile & Viewer**: Displays attached receipt thumbnail (`ReceiptTile` with `allowScan={ENABLE_BILL_SCAN}`) and **`🧾 View receipt`** button opening the full-screen pinch-to-zoom thermal receipt modal (supporting both SVG mock receipts and photo receipts).
   - **Paid By**: Single payer or `More than one person` multi-payer exact split (e.g., *You S$138.70 + Priya S$100.00* at Let's Relax Spa).
   - **5 Split Modes**:
     - **`🧾 By receipt items (N)`**: Interactive member-chip assignment per line item, **`🍺` non-drinker exclusion** toggle (e.g., excluding Aisha from *Chang Draft Beer Tower* and *Bangkok Sunset Cocktails*), `"Load sample receipt items"` helper when starting from scratch, and automatic proportional distribution of `10% Service Charge` + `7% VAT` to the cent via `allocateItemized()`.
     - **`Equally`**, **`Exact amounts`**, **`Percentages`**, **`Shares`**.

4. **C4. Group Balances & 1-Tap WhatsApp Tally (`GroupBalancesView`)**:
   - All 5 members' net standing with zero-sum verification (e.g., `Liam +S$605.30` balanced against `Aisha −S$340.97`, `Priya −S$122.27`, `Kenji −S$91.32`, `You −S$50.74`).
   - Interactive **`Simplify debts`** toggle reducing pairwise debts to the fewest transfers.
   - Per-transfer **`Record`** quick-settle button.
   - **`Send settlement summary`** card with formatted preview, **`💬 Share on WhatsApp`** (`#25D366`), and **`Copy`**.

5. **C5. Group Totals & Member Fairness (`GroupTotalsView` — `Totals` Sub-Tab)**:
   - **3 KPI Summary Tiles**: `Group total` (`S$2,040.09`), `Your share` (`S$449.32`), `You paid` (`S$398.58`).
   - **Chart 1 — Category Donut Ring (`CategoryDonutChart`)**: `react-native-svg` donut ring powered by `categoryBreakdown()` showing exact percentages & spend (`Travel 58.8%`, `Food 22.3%`, `Fun 11.7%`, `Groceries 4.5%`, `Transport 2.6%`).
   - **Chart 2 — Member Paid vs. Fair Share (`MemberPaidVsShareChart`)**: Dual horizontal bars (`Paid` in `#15803D` vs. `Fair share` in `#A16207`) powered by `memberComparison()` making it immediately obvious who fronted the trip and who is under-contributed.

6. **C6. Dedicated Trip & FX Analytics (`TripView` — `Trip` Sub-Tab)**:
   - **Trip Metadata Card**: Destination (`Bangkok`), date window (`Nov 12–15, 2026`), duration (`4 days · 5 friends`), default foreign currency (`THB`), and locked exchange rate (`1 THB = 0.0385 SGD`) with quick **Edit Trip** sheet trigger.
   - **Chart 3 — Currency Exposure (`CurrencyExposureCard`)**: Stacked proportionality bar powered by `currencyBreakdown()` comparing native base currency (`🇸🇬 SGD · 58.8% · S$1,200.00 · 1 bill`) vs. converted foreign spend (`🇹🇭 THB · 41.2% · ฿21,820.35 → S$840.09 · 6 bills`).
   - **Chart 4 — Daily & Cumulative Spend (`DailySpendChart`)**: Day-by-day spend bars + cumulative spend trajectory (`Nov 12 S$1,439` → `Nov 13 S$302` → `Nov 14 S$298`) powered by `dailySpending()`.

7. **C7. Expense Detail Sheet & Full-Screen Receipt Viewer (`ExpenseDetailSheet` + `ReceiptZoomModal`)**:
   - Displays dual-currency totals, category, date, tappable receipt preview (opens pinch-to-zoom `ReceiptZoomModal`), itemized/payer breakdown, `Edit`, `Delete / Restore`, and group **Comments thread**.

8. **C8. Settle Up Sheet (`PaymentFormSheet`)**:
   - Suggested transfer chips at top (`You → Liam S$50.74`), `Who paid → Paid to` pickers, tabular amount input, date, and optional reference note (e.g., *PayNow ref*).

9. **C9. New Group & Group Settings Sheets (`NewGroupSheet`, `GroupSettingsSheet`)**:
   - Group name, kind (`🏝️ Trip`, `🏠 Home`, `💑 Couple`, `📦 Other`), base currency (**`SGD`, `THB`, `INR`, `USD`, `EUR`, `GBP`, `AUD`, `MYR`**), Trip mode configuration (destination, dates, foreign currency), member management (`Add`, `Rename`, `Leave`/`Remove`), native **`Export CSV`** share action, and **`Delete group`**.

---

### Module B (Flagged / Dormant): `🧾 Bills` Audit & Dispute (`ENABLE_BILL_SCAN = true`, 5 Screens)
Preserved intact for future activation when `ENABLE_BILL_SCAN` is flipped to `true`:
1. **B1. Bills Home & My Bills (`BillsTabScreen`)**: Mounted as Tab 1 (`🧾 Bills` alongside `🤝 Split`), with `Take a photo`, `Upload photo or PDF`, and `My bills` archive with total disputed savings badge.
2. **B2. Native Receipt Camera (`ReceiptCameraScreen`)**: Document edge detection, auto perspective crop, flash toggle, and `1.6s` green laser scan animation.
3. **B3. Interactive Bill Review (`BillReviewScreen`)**: Pinch-to-zoom photo with pulsing `#C2410C` bounding boxes (`box_2d`), live on-device `runChecks(ex, promise)`, `↺` price history, and sticky `[✉️ Write message]` + `[🤝 Split verified total]` handoff via `billToDraft()` (Audit Shield).
4. **B4. Dispute Message Composer Sheet (`DisputeMessageSheet`)**: `Polite | Firm` tone toggle, placeholder-verified text, and 1-tap WhatsApp send (`#25D366`).
5. **B5. OS Share Extension (`ShareReceiptExtension`)**: Share a receipt image/PDF from Mail, WhatsApp, or Files directly to `Check this bill` or `Split with friends`.

---

## Part 5: Phased Implementation Plan (Inside `mobile/`)

1. **Phase 1 — Isolated `mobile/` Scaffold & Shared Core Wiring**:
   - Initialize Expo SDK 53 + Expo Router + NativeWind v4 + `react-native-svg` inside **`mobile/`** (completely separate from root Next.js).
   - Configure `mobile/metro.config.js` and `mobile/tsconfig.json` to import pure zero-DOM modules directly from `../Tallyback/src/split/lib/*` and `../Auth/src/{policy,owner}.ts`.
   - Sync Warm Paper & Ink light/dark tokens from `app/globals.css`.
2. **Phase 2 — Native Passwordless Auth & Account Sheet (`A1–A5`)**:
   - Connect `better-auth` session storage via `expo-secure-store`, 6-digit Email OTP autofill, `react-native-passkeys` + `.well-known` files on `tinkeryard.dev`, and `AccountSheet` / `AdminScreen`.
3. **Phase 3 — Split-First 3-Tab Shell, Bangkok Demo & Core Group Flows (`C1–C4`, `C7–C9`)**:
   - Build the 3-tab bottom bar (`Groups | Friends | Activity`), 1-tap Bangkok Demo loader (`POST /api/tallyback/demo`), `GroupDetailScreen`, `ExpenseFormSheet` (multi-currency `SGD ↔ THB`, itemized splitting with `🍺` non-drinker toggle, multi-payer), full-screen `ReceiptZoomModal`, `GroupBalancesView` with `Simplify debts` + 1-tap WhatsApp tally, and `PaymentFormSheet`.
4. **Phase 4 — Visual Analytics Across `Totals` (`C5`) & Dedicated `Trip` (`C6`) Tabs**:
   - Port the 4 SVG charts (`CategoryDonutChart`, `MemberPaidVsShareChart`, `DailySpendChart`, `CurrencyExposureCard`) to `react-native-svg` backed directly by `@tallyback/split/lib/analytics.ts`.
   - Wire `CategoryDonutChart` + `MemberPaidVsShareChart` into **`Totals`** and `CurrencyExposureCard` + `DailySpendChart` into the dedicated **`Trip`** tab.
5. **Phase 5 — Offline Cache & Optional `ENABLE_BILL_SCAN` Activation**:
   - Add `expo-sqlite` / MMKV offline read cache for groups, balances, and receipts so travelers can inspect expenses without cellular data.
   - Keep `ENABLE_BILL_SCAN = false` until ready to enable Module B (`Bills` camera scanner, bounding-box audit, and OS Share Extension).

---

## Part 6: Implemented F&F Beta Readiness Status

Current state inside `mobile/` ahead of Friends & Family Wave 0 testing:
- **Shell & Modules Implemented:** Split-First 3-tab bottom bar (`Groups`, `Friends`, `Activity`) in [`mobile/app/(tabs)/`](../mobile/app/(tabs)), `GroupDetailScreen` ([`mobile/app/group/[id].tsx`](../mobile/app/group/[id].tsx)) with `Expenses` / `Balances` / `Totals` / `Trip` sub-tabs and zero-DOM charts ([`Charts.tsx`](../mobile/src/components/Charts.tsx)), [`ExpenseFormModal.tsx`](../mobile/src/components/ExpenseFormModal.tsx), [`SettleUpModal.tsx`](../mobile/src/components/SettleUpModal.tsx), [`ReceiptZoomModal.tsx`](../mobile/src/components/ReceiptZoomModal.tsx), and [`NewGroupModal.tsx`](../mobile/src/components/NewGroupModal.tsx) (structured friend rows with optional emails).
- **Auth & Canonical API Host:** Email OTP (`sign-in.tsx`) backed by Better Auth `bearer()` tokens (`Authorization: Bearer <token>` stored in `expo-secure-store` alongside cookie fallback in [`mobile/src/api/auth.ts`](../mobile/src/api/auth.ts)), targeting `https://www.tinkeryard.dev` with 15s request timeouts and automatic `401` session recovery in [`AppContext.tsx`](../mobile/src/state/AppContext.tsx).
- **Demo UX & 14-Day Auto-Removal:** Cold boot defaults to an anonymous Offline Bangkok Demo (`mode === "demo"`, zero hardcoded founder email) with a top Demo banner + 1-tap Sign-In CTA, persisted theme preference (`AsyncStorage`), empty states for expired demos or fresh accounts, and Live-safe `loadOrResetDemo()` (`POST /api/tallyback/demo`).
- **Crash Recovery, Deep Links & Feedback:** Root React [`ErrorBoundary.tsx`](../mobile/src/components/ErrorBoundary.tsx), guarded group load/mutation error states, Expo Router [`+native-intent.tsx`](../mobile/app/+native-intent.tsx) mapping `/tallyback?g=<id>` → `/group/<id>`, [`BetaFeedbackModal.tsx`](../mobile/src/components/BetaFeedbackModal.tsx) wired to `POST /api/feedback` (with diagnostics via [`diagnostics.ts`](../mobile/src/utils/diagnostics.ts)), `__DEV__`-gated `ENABLE_BILL_SCAN` switch, and `ios.supportsTablet: false` in [`mobile/app.json`](../mobile/app.json).
