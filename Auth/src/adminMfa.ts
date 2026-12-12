import "server-only";
import { createHmac, randomBytes, randomInt } from "crypto";
import { NextResponse } from "next/server";
import { generateAuthenticationOptions, verifyAuthenticationResponse, type AuthenticationResponseJSON } from "@simplewebauthn/server";
import { accessFor, readStepUp, writeStepUp } from "./access";
import {
  canSendCode,
  checkCode,
  CODE_ERRORS,
  emptyState,
  isCodeShape,
  pendingChallenge,
  view,
  withChallenge,
  withCode,
  withPasskey,
  type StepUpState,
} from "./adminStepUp";
import { ensureAuthTables, getAuth } from "./auth";
import { sendAdminCode } from "./email";
import { can } from "./policy";
import { NOT_DASHBOARD_ADMIN, signedInSession, signInRequired } from "./session";
import { siteFor } from "./site";

// /api/admin/verify: the admin dashboard's two-step check (rules: adminStepUp.ts).
//   GET                         where this session is: { stage, hasPasskey, codeSent, ... }
//   POST { step: "passkey-options" }   a WebAuthn challenge limited to the admin's own passkeys
//   POST { step: "passkey", response } check the passkey's answer; on success the email code is sent
//   POST { step: "send-code" }         send a new code (at most one every 30 seconds)
//   POST { step: "code", code }        check the 6 digits; on success /admin opens for 12 hours
// Only signed-in people named in ADMIN_EMAILS get past the first line of every request.

interface PasskeyRow {
  id: string;
  credentialID: string;
  publicKey: string;
  counter: number;
  transports?: string | null;
  userId: string;
}

const refuse = (status: number, error: string, code?: string) => NextResponse.json({ error, ...(code ? { code } : {}) }, { status });

// A key for hashing codes: the sign-in secret, or a per-process random one in local development.
const devKey = randomBytes(32).toString("hex");
const hashCode = (sessionId: string, code: string) =>
  createHmac("sha256", process.env.BETTER_AUTH_SECRET || devKey)
    .update(`admin-code:${sessionId}:${code.trim()}`)
    .digest("hex");

async function adapter() {
  await ensureAuthTables();
  return (await getAuth().$context).adapter;
}

async function passkeysOf(userId: string): Promise<PasskeyRow[]> {
  return (await (await adapter()).findMany({ model: "passkey", where: [{ field: "userId", value: userId }] })) as PasskeyRow[];
}

async function stateOf(sessionId: string, email: string): Promise<StepUpState> {
  const saved = (await readStepUp(sessionId)) as StepUpState | null;
  return saved && saved.email === email ? saved : emptyState(sessionId, email);
}

const save = (s: StepUpState) => writeStepUp(s.sessionId, s.email, s);

// Signed in and named in ADMIN_EMAILS, or the reply to send.
async function who(req: Request) {
  const s = await signedInSession(req);
  if (!s) return signInRequired("open the admin dashboard");
  if (!can(await accessFor(s.user.email), { type: "admin:dashboard" })) return refuse(403, NOT_DASHBOARD_ADMIN, "no_access");
  return s;
}

// Requests that change state must come from this site's own pages.
function fromThisSite(req: Request) {
  const origin = req.headers.get("origin");
  return !origin || siteFor(process.env.BETTER_AUTH_URL).origins.includes(origin);
}

async function sendCode(state: StepUpState): Promise<StepUpState | Response> {
  const ok = canSendCode(state, Date.now());
  if (!ok.ok) return refuse(429, ok.error);
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const next = withCode(state, hashCode(state.sessionId, code), Date.now());
  await save(next);
  try {
    await sendAdminCode(state.email, code);
  } catch (e) {
    console.error("admin code email failed:", e instanceof Error ? e.message : e);
    return refuse(502, "Couldn't send the email. Try again in a minute.");
  }
  return next;
}

function guard(fn: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    try {
      return await fn(req);
    } catch (e) {
      console.error("admin verify failed:", e);
      return refuse(500, "Something went wrong on our side. Please try again.");
    }
  };
}

export const status = guard(async (req) => {
  const s = await who(req);
  if (s instanceof Response) return s;
  const state = await stateOf(s.sessionId, s.user.email);
  const hasPasskey = (await passkeysOf(s.user.id)).length > 0;
  return NextResponse.json({ email: s.user.email, hasPasskey, ...view(state, Date.now()) });
});

export const step = guard(async (req) => {
  if (!fromThisSite(req)) return refuse(403, "This request didn't come from Tinkeryard.");
  const s = await who(req);
  if (s instanceof Response) return s;
  const body = (await req.json().catch(() => ({}))) as { step?: string; response?: AuthenticationResponseJSON; code?: unknown };
  let state = await stateOf(s.sessionId, s.user.email);
  const { rpID, origins } = siteFor(process.env.BETTER_AUTH_URL);

  switch (body.step) {
    case "passkey-options": {
      const keys = await passkeysOf(s.user.id);
      if (!keys.length) return refuse(400, "Add a passkey to your account first.", "no_passkey");
      const options = await generateAuthenticationOptions({
        rpID,
        userVerification: "preferred",
        allowCredentials: keys.map((k) => ({ id: k.credentialID, transports: k.transports ? (k.transports.split(",") as never) : undefined })),
      });
      await save(withChallenge(state, options.challenge, Date.now()));
      return NextResponse.json(options);
    }

    case "passkey": {
      const challenge = pendingChallenge(state, Date.now());
      if (!challenge) return refuse(400, "That passkey prompt expired. Try again.");
      const response = body.response;
      if (!response?.id) return refuse(400, "No passkey answer was sent.");
      // Only the admin's own passkeys count, never someone else's on the same device.
      const key = (await passkeysOf(s.user.id)).find((k) => k.credentialID === response.id);
      if (!key) return refuse(400, "That passkey isn't registered to your account.");
      let verified = false;
      let newCounter = key.counter;
      try {
        const v = await verifyAuthenticationResponse({
          response,
          expectedChallenge: challenge,
          expectedOrigin: origins,
          expectedRPID: rpID,
          credential: {
            id: key.credentialID,
            publicKey: new Uint8Array(Buffer.from(key.publicKey, "base64")),
            counter: key.counter,
            transports: key.transports ? (key.transports.split(",") as never) : undefined,
          },
          requireUserVerification: false,
        });
        verified = v.verified;
        newCounter = v.authenticationInfo.newCounter;
      } catch (e) {
        console.error("admin passkey check failed:", e instanceof Error ? e.message : e);
      }
      // The challenge is single-use, pass or fail.
      state = { ...state, challenge: null, challengeExpires: null };
      if (!verified) {
        await save(state);
        return refuse(400, "The passkey couldn't be confirmed. Try again.");
      }
      await (await adapter()).update({ model: "passkey", where: [{ field: "id", value: key.id }], update: { counter: newCounter } });
      state = withPasskey(state, Date.now());
      await save(state);
      // Step 2 follows straight away: email the code.
      const sent = await sendCode(state);
      if (sent instanceof Response) return sent;
      return NextResponse.json(view(sent, Date.now()));
    }

    case "send-code": {
      const sent = await sendCode(state);
      if (sent instanceof Response) return sent;
      return NextResponse.json(view(sent, Date.now()));
    }

    case "code": {
      if (!isCodeShape(body.code)) return refuse(400, "Enter the 6-digit code from the email.");
      const { result, state: next } = checkCode(state, hashCode(s.sessionId, body.code), Date.now());
      if (next) await save(next);
      if (result !== "ok") return refuse(400, CODE_ERRORS[result], result);
      return NextResponse.json(view(next, Date.now()));
    }

    default:
      return refuse(400, "Unknown step.");
  }
});
