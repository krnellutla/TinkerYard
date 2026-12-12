# 02 — Database Schema

What Tinkeryard stores, where, and who can read it. (The file keeps its old name so existing links work; the "ledger" it once described was TallyBack's, which moved to its own repository.)

---

## Two modes: Postgres or local files

| Setting | Where data goes |
| --- | --- |
| `DATABASE_URL` (or `POSTGRES_URL`) set | Neon Postgres. Tables are created on the first request that needs them, with `create table if not exists` / `add column if not exists`, so there's no migration to run. |
| Not set | Local JSON files in `.data/` (in the operating system's temp folder on Vercel). Better Auth's own tables are kept in memory and reset when the server restarts. |

`.data/` is git-ignored. In production `DATABASE_URL` is required: sign-in refuses to start without it (`getAuth()` in `Auth/src/auth.ts`).

| Part | Postgres tables | Local file |
| --- | --- | --- |
| Review Scout (`Reviewscout/src/lib/store.ts`) | `scout_searches` | `.data/reviewscout.json` |
| Sign-in list, invites, feedback (`Auth/src/access.ts`) | `ty_access`, `ty_access_log`, `ty_invites`, `ty_feedback`, `ty_admin_mfa` | `.data/access.json` |
| Better Auth (`Auth/src/auth.ts`) | `user`, `session`, `account`, `verification`, `passkey` | in memory |

> **Shared database:** the production Neon database is also used by TallyBack at tallyback.tinkeryard.dev, which keeps its own tables (`bills`, `sb_*` and others) there and shares the Better Auth and `ty_*` tables, so the same accounts work on both sites. Keep that in mind before dropping tables or moving this site to another database.

---

## `scout_searches` — one row per product search

| Column | Type | What it holds |
| --- | --- | --- |
| `id` | `uuid` (primary key) | The search |
| `user_id` | `text`, nullable | The account that owns it; null for a search made before sign-in was required |
| `device_id` | `text` | A random id kept in the browser (`localStorage` key `rs-device`) |
| `topic` | `text` | What was searched for (up to 300 characters) |
| `n_videos` | `int` | How many videos were asked for (2–8) |
| `with_comments` | `boolean` | Whether top comments were read too |
| `corpus` | `text` | Every transcript (and comment) collected, so follow-ups don't ask YouTube again |
| `found` | `jsonb` | The videos: `id`, `title`, `channel`, `url`, and `skipped` (why one was left out, or null) |
| `messages` | `jsonb` | The chat as shown: the product question first, then answers and follow-ups (`{ role, content }`) |
| `model` | `text`, nullable | The model that wrote the latest answer, e.g. `gemini-3.8-flash` or `groq/openai/gpt-oss-20b` |
| `created_at`, `updated_at` | `timestamptz` | |

Indexes: `(device_id, created_at desc)` and `(user_id, created_at desc)`.

**Who can read a search** (`ownerSql` / `ownsRow` in `store.ts`): the account in `user_id`; or, for a row no account has claimed, the device in `device_id`. The first time a signed-in person lists their searches on a device, that device's unclaimed searches become theirs (`claimDevice`). The list leaves out `corpus`, since it can be over 100 KB per row.

---

## Sign-in list and history (`Auth/src/access.ts`)

### `ty_access` — one row per person added in `/admin`

| Column | Type | Notes |
| --- | --- | --- |
| `email` | `text` (primary key) | Lower-cased |
| `role` | `text` | `admin` or `member` |
| `apps` | `jsonb` | App ids granted, e.g. `["reviewscout"]`. Ids of apps that aren't in this site (`tallyback`, `splitbill`) are ignored here |
| `status` | `text` | `active` or `suspended` (suspending also ends their sessions) |
| `note` | `text` | Free text, e.g. "Invited by …" |
| `created_by` | `text` | Email of the admin (or inviter) who added them |
| `created_at`, `updated_at` | `timestamptz` | |

People named in `ADMIN_EMAILS` are admins without a row, and can't be changed from the dashboard. People in `ALLOWED_EMAILS` get every app as members until an admin gives them a row. The order is in `resolveAccess()` (`Auth/src/policy.ts`).

### `ty_access_log` — every change in `/admin`

`id` (`uuid`), `actor` (who did it), `email` (to whom), `change` (e.g. "role Member → Admin; suspended"), `created_at`. The dashboard shows the most recent 50.

### `ty_invites` — invites members send

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` | |
| `inviter` | `text` | Who sent it |
| `email` | `text` | Who it's for |
| `token_hash` | `text`, unique | SHA-256 of the link's random token; the token itself is never stored |
| `created_at` | `timestamptz` | |
| `revoked_at` | `timestamptz`, nullable | Set when the inviter takes it back before the friend joins |

Sending an invite also adds the friend to `ty_access` as a member with the inviter's apps. Members get `INVITES_PER_PERSON` invites (default 3) once they have a passkey; admins have no limit. Rules: `Auth/src/invites.ts`.

### `ty_feedback` — notes sent from the feedback form

`id`, `email`, `app`, `mood` (1–5 or null), `kind` (`idea`, `problem`, `praise`), `message` (up to 2,000 characters), `page` (the path only: the `?query` and `#hash` are dropped), `device` (browser user agent), `created_at`, `resolved_at`. Each person can send 20 a day. Admins read them under **Feedback** in `/admin`.

### `ty_admin_mfa` — the admin dashboard's two-step check

One row per Better Auth session that has started the check: `session_id` (primary key), `email`, `state` (jsonb: the pending passkey challenge, when the passkey was confirmed, the HMAC of the emailed code with its expiry and wrong-try count, and `verifiedUntil`), `updated_at`. The code itself is never stored. Rows untouched for two days are deleted whenever a row is saved. Rules: `Auth/src/adminStepUp.ts`.

---

## Better Auth tables

`user`, `session`, `account`, `verification` and `passkey` are Better Auth's own, created by its migration helper on first use (`ensureAuthTables()` in `Auth/src/auth.ts`). Codes and magic-link tokens are stored hashed. Sessions last 30 days.
