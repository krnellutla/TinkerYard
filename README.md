# Tinkeryard

> Small AI tools built in the open, at [tinkeryard.dev](https://tinkeryard.dev): the landing page, **Review Scout** (grounded YouTube review synthesizer) and the shared sign-in, built on **Next.js 15 App Router**, **Neon Serverless Postgres** and **Better Auth** (Email OTP + Magic Link + WebAuthn Passkeys).
>
> **TallyBack** (receipt auditing + group expense splitting, web and mobile) moved to its own repository, [krnellutla/Tallyback](https://github.com/krnellutla/Tallyback), and runs at [tallyback.tinkeryard.dev](https://tallyback.tinkeryard.dev). Its old addresses here (`/tallyback/*`, `/api/tallyback/*`, `/splitbill`, `/privacy`, `/terms`) forward there (`next.config.ts`).

---

## What's here

- **Landing page (`/`):** plain HTML in `public/index.html`; its TallyBack links point at the new site.
- **Review Scout (`/reviewscout`):** fetches and synthesizes YouTube review transcripts and viewer comments into grounded Q&A threads (`Reviewscout/`).
- **Invite-only sign-in & access (`Auth/`):** Better Auth passwordless 6-digit email OTP, magic links, WebAuthn passkeys, admin people management (`/admin`), passkey-gated friend invites (`INVITES_PER_PERSON`) and the feedback inbox.
- **Shared UI (`ui/`):** the filling-circle progress ring.

---

## 5-Minute Quickstart

1. **Prerequisites:** Node.js **20+** and `npm`.
2. **Install & configure environment:**
   ```bash
   npm install
   cp .env.example .env.local
   ```
3. **Set minimal env vars in `.env.local`:**
   ```dotenv
   BETTER_AUTH_SECRET=replace-with-32-char-random-secret
   BETTER_AUTH_URL=http://localhost:3000
   ADMIN_EMAILS=you@example.com
   GEMINI_API_KEY=your-gemini-api-key
   ```
   - *Database optional locally:* omit `DATABASE_URL` to run against local `.data/` storage, or point it at a **Neon Serverless Postgres** branch (tables auto-create on first request).
   - *Email optional locally:* omit `RESEND_API_KEY` to print 6-digit codes and magic links to the server log.
4. **Run the app & tests:**
   ```bash
   npm run dev     # http://localhost:3000 (landing) & /reviewscout
   npm test        # Unit tests across Review Scout, Auth and ui
   ```

---

## Docs (`/docs`)

The docs below were written when TallyBack lived here; each now starts with a note, and the TallyBack and mobile sections are historical (current copies live in the Tallyback repo).

| Guide | What It Covers |
| --- | --- |
| [**01 — Architecture & Stack**](./docs/01-ARCHITECTURE-AND-STACK.md) | Next.js App Router, module boundaries, RSC/client split, PWA patterns. |
| [**02 — Database Schema**](./docs/02-DATABASE-SCHEMA-AND-LEDGER.md) | Neon & `.data/` dual-mode storage, `ty_*` (sign-in list, invites, feedback) and `searches` tables. |
| [**04 — API & Configuration**](./docs/04-API-AND-SERVER-ACTIONS.md) | Route catalog, Zod validation, Better Auth / RBAC guards, environment variables. |
| [**05 — Developer Setup & Runbook**](./docs/05-DEVELOPER-SETUP-AND-RUNBOOK.md) | Neon branch setup, Resend templates (`emails/`), passkey/access E2E scripts, deployment checklist. |
| [**06 — User Manual**](./docs/06-APPLICATION-USER-MANUAL.md) | Sign-in, invites, PWA install and Review Scout. |
