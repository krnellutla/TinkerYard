# 04 — API Reference & Configuration

Every route below is a thin file under `app/api/` that re-exports a handler from `Reviewscout/src/api/` or `Auth/src/`. There are no Server Actions; the pages call these routes with `fetch`. Every reply is JSON, including errors (`{ "error": "…" }`), even when something unexpected throws.

---

## Who may call what

| Check | Used by | Fails with |
| --- | --- | --- |
| `appUser(req, "reviewscout")` (`Auth/src/session.ts`) | Every Review Scout route | `401 { error, code: "sign_in" }` when signed out; `403 { error, code: "no_access" }` without access to Review Scout (not granted, suspended, or removed since signing in) |
| `adminUser(req)` | `/api/admin/people`, reading and resolving feedback | `401` signed out; `403 no_access` not an admin named in `ADMIN_EMAILS`; `403 admin_2fa` the two-step check (passkey + email code) hasn't been passed on this session in the last 12 hours |
| `signedInUser(req)` | `/api/access`, `/api/invites`, sending feedback | `401` signed out |

Sign-in itself is cookie-based (Better Auth). Better Auth also accepts `Authorization: Bearer <token>` (its `bearer()` plugin), which nothing in this site uses now.

---

## Review Scout — `/api/reviewscout/searches`

All four need sign-in and Review Scout access. `deviceId` is the random id the page keeps in `localStorage` (`rs-device`); it lets a signed-in person pick up searches made on that device before sign-in was required.

### `GET /api/reviewscout/searches?deviceId=…`

Your past searches, newest first (up to 50). Also claims the device's unclaimed searches for your account.

```json
{ "searches": [{ "id": "…", "topic": "Pixel 11 Pro camera", "createdAt": "…", "videos": 5 }] }
```

`videos` counts the videos that were actually read (skipped ones aren't counted).

### `POST /api/reviewscout/searches` — find and read the videos

Body: `{ "deviceId": "…", "topic": "…", "nVideos": 5, "withComments": false }`

| Field | Rules |
| --- | --- |
| `topic` | Required; trimmed, cut to 300 characters |
| `nVideos` | Rounded and kept between 2 and 8 (default 5) |
| `withComments` | Also read the top 20 comments per video (slower) |

Replies:

| Status | When | Body |
| --- | --- | --- |
| `200` | At least one transcript was read; the search is saved | `{ id, topic, found, chars }` |
| `400` | No topic | `{ error }` |
| `422` | No video had a usable English transcript | `{ error, found }` |
| `429` | YouTube is limiting transcript downloads from this server | `{ error, found }` |
| `502` | YouTube couldn't be reached | `{ error }` |

`found` lists every video: `{ id, title, channel, url, skipped }`, where `skipped` is null or why it was left out (e.g. `"no English transcript"`, `"YouTube rate limit"`). Runs up to 60 seconds (`maxDuration`).

### `POST /api/reviewscout/searches/[id]/ask` — summary or follow-up

Body: `{ "deviceId": "…", "message": "…" }`

- **No `message`:** writes the summary. If it's already written, returns the saved chat without calling the model again.
- **With `message`:** answers a follow-up (cut to 2,000 characters) from the same videos, with the whole conversation as context.

| Status | When | Body |
| --- | --- | --- |
| `200` | Answer written and saved | `{ messages }`, the whole chat as `{ role, content }` |
| `404` | Not your search, or it doesn't exist | `{ error }` |
| `429` | Every model was busy | `{ error }` |
| `500` | The model call failed another way | `{ error }` |

With neither `GEMINI_API_KEY` nor `GROQ_API_KEY` set, it replies `200` with a placeholder answer listing the videos collected, and saves nothing. Runs up to 60 seconds.

### `GET /api/reviewscout/searches/[id]?deviceId=…`

Reopens a past search: `{ id, topic, found, messages }` (not the transcripts). `404` if it isn't yours.

---

## Sign-in — `/api/auth/*`

Handled by Better Auth (`app/api/auth/[...all]/route.ts` → `Auth/src/handler.ts`). The ones the sign-in screen uses:

| Route | What it does |
| --- | --- |
| `POST /api/auth/email-otp/send-verification-otp` | Emails a 6-digit code. Refused with `403` if the email isn't invited. |
| `POST /api/auth/sign-in/email-otp` | Signs in with the email and code (10 minutes, 3 tries) |
| `POST /api/auth/sign-in/magic-link` | Emails a sign-in link instead (10 minutes, one use) |
| `/api/auth/passkey/*` | Create, list, remove passkeys, and sign in with one |
| `GET /api/auth/get-session` | The current session, or `null` |
| `POST /api/auth/sign-out` | Signs out |

Requests from another website are refused (`403`): only the origins from `BETTER_AUTH_URL` are trusted (`Auth/src/site.ts`).

---

## Access, admin, invites and feedback

| Route | Who | What |
| --- | --- | --- |
| `GET /api/access` | Signed in | `{ email, role, status, apps, admin }`: what the nav, the sign-in wall and `/admin` show you |
| `GET /api/admin/verify` | `ADMIN_EMAILS` admins | Where this session is in the two-step check: `{ email, hasPasskey, stage: "passkey"\|"code"\|"verified", codeSent, resendInSec, attemptsLeft, verifiedUntil }` |
| `POST /api/admin/verify` | `ADMIN_EMAILS` admins, from this site's own origin | `{ step: "passkey-options" }` returns WebAuthn options limited to your passkeys. `{ step: "passkey", response }` checks the passkey and emails the code. `{ step: "send-code" }` resends (`429` within 30 seconds). `{ step: "code", code: "123456" }` opens the dashboard for 12 hours; wrong codes return `400` with `code` `wrong`, `expired`, `too_many`, `no_code` or `no_passkey` |
| `GET /api/admin/people` | Admins | Everyone on any list, the last 50 changes, the apps and roles |
| `POST /api/admin/people` | Admins | Add or change someone: `{ email, role: "admin"\|"member", apps: ["reviewscout"], status: "active"\|"suspended", note }` (note up to 200 characters). Suspending signs them out everywhere. |
| `DELETE /api/admin/people?email=…` | Admins | Take someone off the dashboard list. If they're still in `ALLOWED_EMAILS` they fall back to that; otherwise they're signed out. |
| `GET /api/invites` | Signed in | Your invites and how many you have left: `{ allowed, reason, left, limit, invites }` |
| `POST /api/invites` | Signed in, with a passkey | `{ email }`: adds them as a member with your apps and emails them a link |
| `DELETE /api/invites?id=…` | The inviter | Takes back an invite the friend hasn't used yet |
| `GET /api/invites/lookup?t=…` | Anyone | Which email an invite link is for, so the sign-in screen can fill it in |
| `POST /api/feedback` | Signed in | `{ app: "reviewscout", mood, kind, message, page }`; 20 a day per person |
| `GET /api/feedback` / `PATCH /api/feedback` | Admins | Read feedback; mark one done or open again (`{ id, resolved }`) |

The admin routes refuse (`409`) changes that would lock things up: changing someone named in `ADMIN_EMAILS`, demoting, suspending or removing yourself, or leaving no active admin.

> No page here shows a feedback form at the moment (TallyBack's was the only one); the route and the inbox in `/admin` still work.

---

## Environment variables

Copy `.env.example` to `.env.local`. Never commit real values.

| Variable | Needed | What it does |
| --- | --- | --- |
| `GEMINI_API_KEY` | For summaries | Gemini writes Review Scout's summaries and answers |
| `GEMINI_MODEL` | Optional | First Gemini model to try (default `gemini-3.8-flash`) |
| `GROQ_API_KEY` | Optional | Backup when Gemini is busy or not set |
| `GROQ_TEXT_MODEL` | Optional | Groq model (default `openai/gpt-oss-20b`) |
| `DATABASE_URL` (or `POSTGRES_URL`) | Production | Neon Postgres; without it, data goes to `.data/` |
| `BETTER_AUTH_SECRET` | Production | Signs sessions; generate with `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | Production | The site's address, e.g. `https://tinkeryard.dev`; sets trusted origins and the passkey site |
| `RESEND_API_KEY` | Production | Sends emails; without it locally, codes and links are printed to the server log |
| `EMAIL_FROM` | Optional | Sender, default `Tinkeryard <login@tinkeryard.dev>` |
| `RESEND_TEMPLATE_SIGN_IN_CODE`, `RESEND_TEMPLATE_SIGN_IN_LINK`, `RESEND_TEMPLATE_NOTIFICATION` | Optional | Resend template ids; without them emails go out as plain text |
| `ADMIN_EMAILS` | Yes | Comma-separated admins who can't be locked out |
| `ALLOWED_EMAILS` | Optional | The older invite list: members with every app until an admin edits them |
| `INVITES_PER_PERSON` | Optional | Invites per member (default 3; 0 turns them off) |
| `FEEDBACK_EMAIL` | Optional | Also email each piece of feedback here |
