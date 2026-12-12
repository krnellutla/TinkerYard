# 01 — Architecture & Tech Stack

Tinkeryard ([tinkeryard.dev](https://tinkeryard.dev)) is one Next.js 15 App Router app with three parts:

- **The landing page** at `/`: plain HTML in `public/index.html`, served by a rewrite in `next.config.ts`.
- **Review Scout** at `/reviewscout`: type a product, and it reads what YouTube reviewers said (transcripts, and optionally top comments), then writes a cited summary you can ask follow-ups about.
- **Sign-in and access** (`Auth/`): invite-only accounts with email codes, magic links and passkeys, an admin dashboard at `/admin`, friend invites and a feedback inbox.

TallyBack used to live here too. It moved to its own repository, [krnellutla/Tallyback](https://github.com/krnellutla/Tallyback), and site, [tallyback.tinkeryard.dev](https://tallyback.tinkeryard.dev). Its old addresses on this site forward there (see [Redirects](#redirects)).

---

## System diagram

```mermaid
graph TD
    Browser["Browser / installed PWA"]

    subgraph Next["Next.js 15 on Vercel (tinkeryard.dev)"]
        Landing["/ → public/index.html"]
        Wall["app/(apps)/layout.tsx\nRequireSignIn wall + nav"]
        RSUI["/reviewscout\nReviewscout/src/ui/Home.tsx"]
        Admin["/admin\nAuth/src/ui/Admin.tsx"]
        RSAPI["/api/reviewscout/searches/*"]
        AuthAPI["/api/auth/* (Better Auth)\n/api/access, /api/admin/people,\n/api/admin/verify\n/api/invites, /api/feedback"]
        Redirects["next.config.ts redirects\n/tallyback/*, /api/tallyback/*,\n/splitbill, /privacy, /terms"]
    end

    YouTube["YouTube\n(youtubei.js: search, captions, comments)"]
    Gemini["Google Gemini\n(@google/genai)"]
    Groq["Groq\n(OpenAI-compatible API, backup)"]
    Neon[("Neon Postgres\nscout_searches, ty_*, Better Auth tables")]
    Resend["Resend\nsign-in and notice emails"]
    TB["tallyback.tinkeryard.dev"]

    Browser --> Landing
    Browser --> Wall --> RSUI & Admin
    RSUI --> RSAPI
    Admin --> AuthAPI
    RSAPI --> YouTube
    RSAPI --> Gemini
    RSAPI -. busy or no key .-> Groq
    RSAPI --> Neon
    AuthAPI --> Neon
    AuthAPI --> Resend
    Browser -. old TallyBack links .-> Redirects --> TB
```

---

## Folders and path aliases

Each part keeps its code in its own folder; the files under `app/` are thin route files that re-export from those folders.

| Folder | Alias (`tsconfig.json`) | What's in it |
| --- | --- | --- |
| `Reviewscout/src/` | `@reviewscout/*` | `lib/youtube.ts` (search, transcripts, comments), `lib/captions.ts` (caption XML → text with `[mm:ss]` marks), `lib/llm.ts` (Gemini, then Groq), `lib/prompts.ts`, `lib/turns.ts`, `lib/store.ts` (Neon or local JSON), `api/*` (route handlers), `ui/Home.tsx` |
| `Auth/src/` | `@signin/*` | `auth.ts` (Better Auth setup), `policy.ts` (roles and app access), `access.ts` (sign-in list, invites, feedback storage), `session.ts` (`appUser`, `adminUser`), `adminStepUp.ts` + `adminMfa.ts` (the admin dashboard's passkey + email-code check), `site.ts` (trusted origins, passkey site), `email.ts` + `emailPayload.ts` (Resend), `admin.ts`, `inviteApi.ts`, `feedbackApi.ts`, `ui/*` |
| `ui/` | `@ui/*` | `ProgressRing.tsx`, the filling-circle loading indicator, and `progress.ts` (how it paces itself) |
| `app/` | — | Routes, the shared layout, PWA manifest and icons |
| `public/` | — | `index.html`, the landing page |
| `emails/` | — | HTML for the three Resend templates (see [05](./05-DEVELOPER-SETUP-AND-RUNBOOK.md)) |

---

## How a Review Scout search runs

A search is two requests, so the page can show which videos were found while the summary is still being written.

1. **Find and read** — `POST /api/reviewscout/searches` (`Reviewscout/src/api/searches.ts`):
   - searches YouTube for `"<topic> review"` and takes the top 2–8 videos (5 by default);
   - fetches each video's English captions at the same time, preferring captions a person wrote over automatic ones. It asks as YouTube's Android, then iOS, client, because the web client hides caption tracks;
   - turns each caption file into text with a `[mm:ss]` marker about once a minute, capped at 12,000 characters per video (`captions.ts`);
   - optionally adds the top 20 viewer comments per video;
   - saves the search, including all the transcripts (the *corpus*), and returns the videos found and any that were skipped (no transcript, region block, or YouTube rate limit).
2. **Summarise** — `POST /api/reviewscout/searches/[id]/ask` with no message (`ask.ts`):
   - sends the corpus and a fixed brief (`prompts.ts`) to the model;
   - the brief asks for a verdict, where reviewers agree and disagree, deal-breakers and the videos used, every claim cited as `[Channel @ mm:ss](link)`, and "not covered in these videos" rather than a guess;
   - saves the answer with the name of the model that wrote it.
3. **Follow-ups** — the same `ask` route with a `message`. The model gets the whole conversation, with the original summary brief first (`turns.ts`), and answers from the saved corpus, so YouTube isn't asked again.

### Models

`Reviewscout/src/lib/llm.ts` tries, in order:

1. Gemini `GEMINI_MODEL` (default `gemini-3.8-flash`), then `gemini-3.5-flash`, then `gemini-flash-latest`. Each is tried twice when it's busy (429/500/503); a model that times out (20 s per attempt) hands over to the next.
2. Groq `GROQ_TEXT_MODEL` (default `openai/gpt-oss-20b`) if every Gemini model fails, or if there's no Gemini key. A short Groq rate limit (10 s or less) is waited out once.

The Gemini attempts share a 35-second budget, which leaves room for the Groq backup inside Vercel's 60-second function limit (`maxDuration = 60` on both POST routes). With neither key set, the summary step returns a placeholder listing the videos collected.

---

## Sign-in and access

- **Better Auth** (`Auth/src/auth.ts`) with three plugins: 6-digit email codes (`emailOTP`, 10 minutes, 3 tries, stored hashed), magic links (10 minutes, stored hashed) and passkeys (`@better-auth/passkey`, discoverable credentials). A `bearer()` plugin also accepts `Authorization: Bearer` tokens; it was added for TallyBack's mobile app and isn't used by anything here now.
- **Invite-only**, enforced three times: before a code or link is sent (`hooks.before`), before an account is created, and before a session starts, which is what stops someone who was removed or suspended from signing in with a passkey.
- **Who may do what** lives in one pure function, `can()` in `Auth/src/policy.ts`. There are two roles: *admin* (every app and unlimited invites) and *member* (only the apps granted). The admin dashboard is a separate permission, `admin:dashboard`: only admins named in `ADMIN_EMAILS` have it, so promoting someone to admin inside the dashboard never gives them the dashboard. Review Scout is the only app here now. People come from `ADMIN_EMAILS` (locked admins), the dashboard's list (`ty_access`) or the older `ALLOWED_EMAILS`.
- **Admin dashboard two-step check** (`Auth/src/adminStepUp.ts` rules, `Auth/src/adminMfa.ts` server, `Auth/src/ui/AdminVerify.tsx` page). Better Auth's `twoFactor` plugin only applies to password sign-ins, which this site doesn't have, so `/admin` has its own step-up on top of sign-in. On each session the admin (1) confirms with one of their own passkeys (a WebAuthn assertion checked with `@simplewebauthn/server` against the `passkey` table, limited to their credentials; no passkey yet means they add one first), then (2) types a 6-digit code emailed to them, which is sent only after step 1. The code is stored as an HMAC keyed with `BETTER_AUTH_SECRET`, works for 10 minutes and allows 5 tries, with one email per 30 seconds. Passing both opens `/admin` for 12 hours on that session only (state in `ty_admin_mfa`, keyed by the Better Auth session id); signing out or another device starts again. `adminUser()` enforces all of it on every admin API call.
- **Every Review Scout route** starts with `appUser(req, "reviewscout")` from `Auth/src/session.ts`: 401 if signed out, 403 if the person has no access to Review Scout.
- **Sessions** last 30 days and live in Postgres; the signed cookie is trusted for 5 minutes to skip most database reads.
- **Trusted origins and the passkey site** come from `BETTER_AUTH_URL` (`Auth/src/site.ts`). `tinkeryard.dev` and `www.tinkeryard.dev` trust each other, and passkeys belong to `BETTER_AUTH_URL`'s host.

---

## Storage

Every part works the same way: Postgres (Neon) when `DATABASE_URL` is set, otherwise a local JSON file in `.data/`, so the app runs with no setup. Tables are created on first use; there's no SQL to run by hand. Details in [02](./02-DATABASE-SCHEMA-AND-LEDGER.md).

The Review Scout and `Auth/src/access.ts` data code uses `@neondatabase/serverless` (Neon's HTTP driver); Better Auth uses `pg`. Moving to a non-Neon Postgres (such as Supabase) means swapping the Neon driver in those `db()` helpers.

---

## Redirects

TallyBack's old addresses forward, with a 308 that keeps the method and body, to the same path on `https://tallyback.tinkeryard.dev`, so bookmarks, the app store listings and older mobile builds keep working (`next.config.ts`):

| Old address on tinkeryard.dev | Goes to |
| --- | --- |
| `/tallyback`, `/tallyback/*` | `/tallyback/*` on the new site, with the query string |
| `/api/tallyback/*` | `/api/tallyback/*` on the new site |
| `/splitbill` | `/tallyback?tab=split` on the new site |
| `/privacy`, `/terms` | the same pages on the new site (they were TallyBack's) |

The old `reviewscout.tinkeryard.dev` subdomain also forwards to `/reviewscout`.

---

## Stack

- **Framework:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS 4.
- **YouTube:** `youtubei.js` (no API key; one session per server instance).
- **AI:** `@google/genai` for Gemini; Groq through its OpenAI-compatible REST API.
- **Database:** Neon Postgres via `@neondatabase/serverless`; Better Auth via `pg`.
- **Email:** Resend's REST API, with designed templates and a plain-text fallback.
- **Validation:** Zod on the sign-in, admin, invite and feedback routes.
- **Tests:** Node's test runner through `tsx --test` (`npm test`).
- **Hosting:** Vercel, deployed from `main`.

---

## Installable app (PWA)

`app/manifest.ts` makes the site installable: it opens full-screen at `/home`, a launcher with your apps and, for admins, the dashboard. On phones a bottom tab bar (`app/(apps)/TabBar.tsx`) switches between Home and the apps you can open.
