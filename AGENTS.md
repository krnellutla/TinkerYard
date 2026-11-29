# TinkerYard — Repository & Agent Working Rules

## 1. Mandatory Documentation Sync
- **Always update relevant documentation right after making code, config, or architecture changes** — in the same turn and commit, never deferred to a follow-up.
- Check and update the matching files whenever behavior or setup changes:
  - [`README.md`](README.md) — high-level overview, commands, environment notes
  - [`docs/01-ARCHITECTURE-AND-STACK.md`](docs/01-ARCHITECTURE-AND-STACK.md) — stack, auth, storage, hosting topology
  - [`docs/02-DATABASE-SCHEMA-AND-LEDGER.md`](docs/02-DATABASE-SCHEMA-AND-LEDGER.md) — database tables, columns, ledger rules
  - [`docs/03-OCR-RECEIPT-PIPELINE.md`](docs/03-OCR-RECEIPT-PIPELINE.md) — receipt scan & LLM pipeline
  - [`docs/04-API-AND-SERVER-ACTIONS.md`](docs/04-API-AND-SERVER-ACTIONS.md) — API routes, payloads, auth headers, rate/size limits
  - [`docs/05-DEVELOPER-SETUP-AND-RUNBOOK.md`](docs/05-DEVELOPER-SETUP-AND-RUNBOOK.md) — local setup & ops runbook
  - [`docs/06-APPLICATION-USER-MANUAL.md`](docs/06-APPLICATION-USER-MANUAL.md) — end-user web & mobile flows
  - [`docs/07-MOBILE-DESIGN-PLAN.md`](docs/07-MOBILE-DESIGN-PLAN.md) — Expo / React Native architecture, screens, UX state
  - [`docs/08-MOBILE-STORE-RELEASE.md`](docs/08-MOBILE-STORE-RELEASE.md) — local Xcode/Gradle build runbook & TestFlight / Play Store release workflow
  - [`docs/09-APP-STORE-LISTING-METADATA.md`](docs/09-APP-STORE-LISTING-METADATA.md) — App Store / Google Play listing copy, URLs, review notes, and screenshot inventory
  - [`mobile/README.md`](mobile/README.md) and [`mobile/CHANGELOG.md`](mobile/CHANGELOG.md) — mobile setup & release notes

## 2. Architecture & Release Invariants
- **Canonical Production API Host:** `https://www.tinkeryard.dev` (apex `tinkeryard.dev` redirects to `www.tinkeryard.dev`; see `Auth/src/site.ts`). Mobile requests should target the non-redirecting canonical host.
- **Mobile Authentication:** Better Auth Email OTP paired with the `bearer()` plugin (`Authorization: Bearer <token>` stored in `expo-secure-store`, with cookie fallback).
- **Zero EAS / Local Native Builds:** Mobile iOS (`.xcarchive` / `.ipa`) and Android (`.aab` / `.apk`) releases are built **100% locally** via `mobile/scripts/*`. Never re-introduce `mobile/eas.json` or EAS Cloud dependencies.
- **Demo Data Policy:** Seeded demo data auto-removes after **14 days** (`DEMO_TTL_DAYS = 14`).
