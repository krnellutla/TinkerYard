# 05 — Developer Setup, Testing & Operations Runbook

How to run Tinkeryard locally, test it, deploy it, and fix the usual problems.

---

## 1. Run it locally

Needs Node.js 20 or later.

```bash
npm install
cp .env.example .env.local
```

The least you need in `.env.local`:

```dotenv
BETTER_AUTH_SECRET=any-long-random-string
BETTER_AUTH_URL=http://localhost:3000
ADMIN_EMAILS=you@example.com
GEMINI_API_KEY=your-gemini-key   # or GROQ_API_KEY; without either, summaries are a placeholder
```

```bash
npm run dev
```

Then open http://localhost:3000 (the landing page) and http://localhost:3000/reviewscout. Sign in with the email in `ADMIN_EMAILS`: without `RESEND_API_KEY`, the 6-digit code is printed in the terminal running `npm run dev`. Opening `/admin` then asks for a passkey (add one on this device when prompted) and a second, admin-only code, which is printed the same way ("… is your Tinkeryard admin code").

---

## 2. Where data goes

| `DATABASE_URL` | What happens |
| --- | --- |
| Not set (the default locally) | Review Scout writes `.data/reviewscout.json`, the sign-in list writes `.data/access.json`, and Better Auth keeps accounts in memory (they reset when the server restarts). |
| A Neon database or branch | Tables are created on the first request that needs them; there's nothing to migrate by hand. |

Point local development at a **Neon branch**, never the production database: the production database is shared with TallyBack at tallyback.tinkeryard.dev. Table details are in [02](./02-DATABASE-SCHEMA-AND-LEDGER.md).

---

## 3. Emails (Resend)

Sign-in codes, sign-in links and notices (such as invites) are sent through Resend (`Auth/src/email.ts`). The HTML for each is in `emails/`; publish them as Resend templates and set their ids:

| Variable | Template file | Its variables |
| --- | --- | --- |
| `RESEND_TEMPLATE_SIGN_IN_CODE` | `emails/sign-in-code.html` | `CODE`, `MINUTES` (`10`) |
| `RESEND_TEMPLATE_SIGN_IN_LINK` | `emails/sign-in-link.html` | `SIGN_IN_URL`, `MINUTES` (`10`) |
| `RESEND_TEMPLATE_NOTIFICATION` | `emails/notification.html` | `APP_NAME`, `HEADING`, `MESSAGE`, `BUTTON_TEXT`, `BUTTON_URL`, `PREVIEW_TEXT` |

- Every variable is sent as text: Resend refuses a number for a template variable declared as a string.
- If a template is missing or rejected, the email goes out as plain text instead, so sign-in never breaks because of a template.
- `EMAIL_FROM` is the sender (default `Tinkeryard <login@tinkeryard.dev>`); its domain must be verified in Resend.
- Without `RESEND_API_KEY`, development prints emails to the terminal; production refuses to send.

---

## 4. Commands and tests

| Command | What it runs |
| --- | --- |
| `npm run dev` | The development server on port 3000 |
| `npm run build` | A production build (also checks types and route exports) |
| `npm start` | Serves the production build |
| `npm run lint` | ESLint |
| `npm test` | Unit tests: `tsx --test Reviewscout/tests/*.test.ts Auth/tests/*.test.ts ui/*.test.ts` |
| `npx tsc --noEmit -p .` | Type check |

The unit tests cover Review Scout's caption parsing, `[mm:ss]` markers and chat turns (`Reviewscout/tests/scout.test.ts`), and the sign-in rules: access policy, invites, emails, passkey site and origins, device markers, sign-in progress (`Auth/tests/`), plus the progress ring's pacing (`ui/progress.test.ts`).

### End-to-end sign-in scripts

Two Node scripts (plain `fetch`, no browser) test sign-in against a running server, reading the codes from its log. Start a server with no database and no `RESEND_API_KEY`, writing its output to a log file:

```bash
DATABASE_URL= RESEND_API_KEY= BETTER_AUTH_SECRET=test-secret-0123456789 BETTER_AUTH_URL=http://localhost:3103 ADMIN_EMAILS=admin@test.local,alice@test.local ALLOWED_EMAILS=old@test.local npx next dev -p 3103 > dev.log 2>&1
```

Then, in another terminal:

```bash
node Auth/scripts/access-e2e.mjs http://localhost:3103 dev.log
```

It checks roles and app access: strangers can't get a code, members only reach what they're granted, granting and suspending take effect at once, and admins can't lock themselves out.

`Auth/scripts/passkey-e2e.mjs` tests passkeys with a software authenticator (a real P-256 key pair): registering, signing in with one, and refusing a forged or replayed one. Run it against the same server; the email you pass must be allowed in (`alice@test.local` is in `ADMIN_EMAILS` above):

```bash
node Auth/scripts/passkey-e2e.mjs http://localhost:3103 dev.log alice@test.local
```

Both print a PASS or FAIL line per check, and exit with an error if any check fails.

---

## 5. Deploying (Vercel + Neon + Resend)

Vercel deploys `main` to production on every push.

1. **Environment variables** (Production):
   - `DATABASE_URL`: the Neon database.
   - `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL=https://tinkeryard.dev`.
   - `ADMIN_EMAILS`, and optionally `ALLOWED_EMAILS` and `INVITES_PER_PERSON`.
   - `RESEND_API_KEY`, `EMAIL_FROM`, the three `RESEND_TEMPLATE_*` ids, and optionally `FEEDBACK_EMAIL`.
   - `GEMINI_API_KEY`, and optionally `GROQ_API_KEY` as a backup.
2. **Addresses:** `tinkeryard.dev` and `www.tinkeryard.dev` trust each other for sign-in. Passkeys belong to the host in `BETTER_AUTH_URL`, so keep it stable: changing it means everyone adds a new passkey.
3. **TallyBack forwarding:** keep the redirects in `next.config.ts` (`/tallyback/*`, `/api/tallyback/*`, `/splitbill`, `/privacy`, `/terms` → tallyback.tinkeryard.dev). The app store listings and older TallyBack mobile builds still use them.
4. **After a deploy:** check `/`, `/reviewscout` (the sign-in wall when signed out), that `/privacy` forwards to tallyback.tinkeryard.dev, and `/manifest.webmanifest`.

---

## 6. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Review Scout says YouTube is limiting transcript downloads (`429`) | YouTube rate-limits caption downloads from cloud servers | Wait a few minutes, or read fewer videos (2–3) |
| "Found no videos with a usable transcript" (`422`) | The top videos have no English captions | Use a more specific product name |
| "The summariser is busy right now" (`429`) | Every Gemini model and Groq were busy | Wait a few seconds and retry; add `GROQ_API_KEY` if it isn't set |
| The summary is a placeholder | Neither `GEMINI_API_KEY` nor `GROQ_API_KEY` is set | Set one and restart |
| `403` after signing in | The email isn't in `ADMIN_EMAILS`, `ALLOWED_EMAILS` or `/admin`, or it's suspended, or it has no access to Review Scout | Add or reactivate them in `/admin`, with Review Scout ticked |
| "That email isn't on the list" when asking for a code | The email isn't invited | Add it in `/admin`, or have a member invite it |
| `/admin` says the dashboard is only for admins named in `ADMIN_EMAILS` | Only people in that setting can open the dashboard; promoting someone to admin inside it doesn't count | Add their email to `ADMIN_EMAILS` and redeploy |
| An admin is stuck on "Confirm it's you" | No passkey on this device, the passkey prompt was closed, or the code expired or ran out of tries | Add or use a passkey on this device, then use **Send a new code**; codes work for 10 minutes and 5 tries |
| A member can't send invites | No passkey on their account yet, or their invites are used up (`INVITES_PER_PERSON`) | Add a passkey from the account menu; admins have no limit |
| Passkey sign-in fails with an origin or site error | The address in the browser doesn't match `BETTER_AUTH_URL` (e.g. `127.0.0.1` vs `localhost`, or a preview URL) | Use the address in `BETTER_AUTH_URL` |
| Codes don't arrive in production | `RESEND_API_KEY` missing, or the sender domain isn't verified | Check the Vercel logs for `[email]` lines and the domain in Resend |
