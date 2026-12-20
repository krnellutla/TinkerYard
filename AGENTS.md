# TinkerYard — Repository & Agent Working Rules

## 1. Mandatory Documentation Sync
- **Always update relevant documentation right after making code, config, or architecture changes** — in the same turn and commit, never deferred to a follow-up.
- Check and update the matching files whenever behavior or setup changes:
  - [`README.md`](README.md) — high-level overview, commands, environment notes
  - [`docs/01-ARCHITECTURE-AND-STACK.md`](docs/01-ARCHITECTURE-AND-STACK.md) — stack, auth, storage, hosting topology
  - [`docs/02-DATABASE-SCHEMA-AND-LEDGER.md`](docs/02-DATABASE-SCHEMA-AND-LEDGER.md) — database tables, columns, ledger rules
  - [`docs/04-API-AND-SERVER-ACTIONS.md`](docs/04-API-AND-SERVER-ACTIONS.md) — API routes, payloads, auth headers, rate/size limits
  - [`docs/05-DEVELOPER-SETUP-AND-RUNBOOK.md`](docs/05-DEVELOPER-SETUP-AND-RUNBOOK.md) — local setup & ops runbook
  - [`docs/06-APPLICATION-USER-MANUAL.md`](docs/06-APPLICATION-USER-MANUAL.md) — end-user flows

## 2. Architecture & Release Invariants
- **TallyBack lives elsewhere:** web, API and the Expo mobile app moved to [krnellutla/Tallyback](https://github.com/krnellutla/Tallyback) and run at `https://tallyback.tinkeryard.dev`. Don't re-add TallyBack code here; keep the forwarding in `next.config.ts` so old links, store listings and older app builds keep working. Pages (`/tallyback/*`, `/splitbill`, `/privacy`, `/terms`) are 308 redirects. `/api/tallyback/*` must stay a **rewrite (proxy), never a redirect**: iOS drops the `Authorization` header on a cross-host redirect, which made every call from mobile build 2 return 401.
- **Canonical host:** `https://www.tinkeryard.dev` (apex `tinkeryard.dev` redirects to `www`; see `Auth/src/site.ts`).
