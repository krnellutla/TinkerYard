# TallyBack — App Store Connect & Google Play Listing Metadata

Copy-paste-ready store metadata for **TallyBack** (`v1.0.0`), aligned with [`mobile/app.json`](../mobile/app.json) and [`app/privacy/page.tsx`](../app/privacy/page.tsx).

---

## 1. Header & Search Results (App Information)

| Field | Value | Limit / Notes |
| :--- | :--- | :--- |
| **Platform** | iOS (`supportsTablet: false`) | iPhone-focused v1.0 |
| **App Name** | `TallyBack` | `9 / 30` chars *(fallback if taken: `TallyBack: Trip & Bill Split`, 28 chars)* |
| **Subtitle** | `Split Trip Bills & Expenses` | `27 / 30` chars |
| **Bundle ID** | `dev.tinkeryard.app` | Matches `ios.bundleIdentifier` in [`mobile/app.json`](../mobile/app.json) |
| **SKU** | `TALLYBACK-IOS-001` | Private App Store Connect identifier |
| **Primary Category** | `Finance` | — |
| **Secondary Category** | `Travel` | — |
| **Age Rating** | `4+` | Answer **No / None** to all content descriptors |
| **Content Rights** | `No` | Contains no licensed third-party content |

---

## 2. Promotional Text (`156 / 170` chars)

```text
Split group trips, dinners, and multi-currency bills down to the cent—itemized receipts, non-drinker splits, simplified debts, and 1-tap WhatsApp summaries.
```

---

## 3. Description (`1,752 / 4,000` chars)

```text
TallyBack makes splitting group trips, shared dinners, and household expenses effortless—without messy spreadsheets or rounding arguments.

Built for real-world travel and friend groups, TallyBack keeps every balance mathematically exact to the cent across iPhone and Web.

SPLIT ANY WAY YOUR GROUP NEEDS
• 5 Split Modes: Equally, Exact amounts, Percentages, Shares, or By Receipt Items.
• Itemized Receipt Splits with Non-Drinker Exclusion: Assign individual line items to specific friends, exclude non-drinkers from bar rounds in one tap, and distribute tax and service charges proportionally.
• Multi-Payer Support: Easily record bills where two or more people pitched in together.

BUILT FOR MULTI-CURRENCY TRIPS
• Track foreign spend (THB, JPY, EUR, USD, GBP, MYR, INR, AUD, SGD, and more) alongside your group's base currency.
• Dedicated Trip Analytics: View daily spend timelines, cumulative trip burn, per-person cost, and currency exposure at a glance.
• Dedicated Totals View: See category donut charts and paid vs. fair-share breakdowns so everyone knows where the trip budget went.

SETTLE FASTER WITH FEWER TRANSFERS
• Simplify Debts: Automatically reduce tangled group IOUs into the fewest possible transfers while preserving exact net balances.
• 1-Tap WhatsApp Tally: Share a clean, readable settlement summary straight to your group chat.
• Expense Comments & Attached Receipts: Keep context, notes, and pinch-to-zoom receipt previews attached directly to each expense.

TRY INSTANTLY—NO ACCOUNT REQUIRED
• Launch straight into a built-in 5-friend Bangkok Long Weekend demo (SGD ↔ THB) with sample itemized receipts and trip analytics—stored locally offline and automatically cleared after 14 days.
• Sign in with passwordless 6-digit Email OTP when invited to sync live groups with friends across devices.

PRIVATE BY DESIGN
• Zero third-party ads, zero cross-app tracking, and encrypted on-device session storage.
```

---

## 4. Keywords (`91 / 100` chars)

```text
expense,tracker,group,travel,shared,settlement,receipt,currency,fx,roommates,budget,friends
```

---

## 5. URLs, Copyright & Compliance

| Field | Value |
| :--- | :--- |
| **Support URL** | `https://www.tinkeryard.dev/privacy#support` |
| **Marketing URL** | `https://www.tinkeryard.dev` |
| **Privacy Policy URL** | `https://www.tinkeryard.dev/privacy` |
| **Terms of Use URL** | `https://www.tinkeryard.dev/terms` |
| **License Agreement (EULA)** | Apple Standard EULA *(App Store Connect → App Information → License Agreement)* |
| **Copyright** | `© 2026 TinkerYard` |
| **Version** | `1.0.0` |
| **Export Compliance** | `No` (`ITSAppUsesNonExemptEncryption: false`) |

*(Optional for **TestFlight → Test Information → License Agreement** — TestFlight allows leaving this blank, or pasting a brief beta notice referencing `https://www.tinkeryard.dev/terms`.)*

---

## 6. App Review Information (App Store Connect)

- **Sign-in required:** **Unchecked** *(the built-in Offline Bangkok Demo works immediately with zero account).*
- **Contact:** Name, phone number, `krishna.nellutla@gmail.com`
- **Review Notes:**

```text
TallyBack launches directly into a full-featured, zero-login "Offline 5-Friend Bangkok Demo (SGD ↔ THB)" so reviewers can test every screen immediately without an account: creating groups, adding/editing expenses across all 5 split modes (including itemized splits with non-drinker exclusion and multi-currency conversion), pinch-to-zoom receipts, Totals & Trip analytics charts, Simplify Debts, settlements, comments, and sharing summaries.

Live cloud sync uses passwordless, invite-only 6-digit Email OTP. If you would also like to test Live Sync, please let us know an email address to allowlist.
```

---

## 7. App Privacy & Google Play Data Safety

- **Data Collected:** Contact Info → **Email Address** only
  - **Purpose:** App Functionality
  - **Linked to User Identity:** Yes
  - **Used for Tracking:** No (`NSPrivacyTracking: false`)
  - **Encrypted in Transit:** Yes (`HTTPS` / `TLS`)

---

## 8. App Store Screenshots (6.3" & 6.9" iPhone Displays · RGB PNG)

Regenerate both sets deterministically with `node mobile/scripts/generate-store-screenshots.mjs`:

- **Primary — `iPhone with Dynamic Island (medium display)` (`1206 × 2622 px`, 6.3"):** [`mobile/store-assets/ios-6.3/`](../mobile/store-assets/ios-6.3)
- **Large Display Backup — 6.9" iPhone Display (`1290 × 2796 px`):** [`mobile/store-assets/ios-6.9/`](../mobile/store-assets/ios-6.9)

1. [`01-groups-home.png`](../mobile/store-assets/ios-6.3/01-groups-home.png) — *Split trips & bills down to the cent*
2. [`02-trip-expenses-fx.png`](../mobile/store-assets/ios-6.3/02-trip-expenses-fx.png) — *Spend abroad. Settle at home.*
3. [`03-itemized-non-drinker.png`](../mobile/store-assets/ios-6.3/03-itemized-non-drinker.png) — *Split every line. Skip non-drinkers.*
4. [`04-totals-trip-analytics.png`](../mobile/store-assets/ios-6.3/04-totals-trip-analytics.png) — *See where every cent went*
5. [`05-balances-whatsapp.png`](../mobile/store-assets/ios-6.3/05-balances-whatsapp.png) — *Fewer transfers. 1-tap chat tally.*
