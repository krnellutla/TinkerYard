// The admin dashboard's two-step check, as pure rules: same input, same answer, easy to test.
// The server side (adminMfa.ts) stores the state, does the crypto and sends the email.
//
// Signing in is one step (an email code, a magic link or a passkey). Before /admin opens, an admin
// named in ADMIN_EMAILS proves it's them twice more, on this session:
//   1. passkey     one of their own passkeys, on this site (something they have)
//   2. email code  6 digits sent to their address after the passkey step (their inbox)
// Then the dashboard stays open for VERIFIED_MS on this session only. Signing out, or a new session
// on another device, starts again from step 1.

export const CHALLENGE_MS = 5 * 60_000; // a passkey prompt must be answered within 5 minutes
export const PASSKEY_VALID_MS = 10 * 60_000; // the email code must follow the passkey within 10 minutes
export const CODE_MS = 10 * 60_000; // an emailed code works for 10 minutes
export const RESEND_MS = 30_000; // at most one email every 30 seconds
export const MAX_ATTEMPTS = 5; // wrong codes before a new one must be sent
export const VERIFIED_MS = 12 * 60 * 60_000; // the dashboard stays open for 12 hours on this session

export interface StepUpState {
  sessionId: string;
  email: string;
  challenge: string | null; // the passkey challenge we issued, until it's answered
  challengeExpires: number | null;
  passkeyAt: number | null; // when a passkey was confirmed
  codeHash: string | null; // HMAC of the emailed code, never the code itself
  codeExpires: number | null;
  codeSentAt: number | null;
  attempts: number; // wrong guesses against the current code
  verifiedUntil: number | null;
}

export type Stage = "passkey" | "code" | "verified";

export const emptyState = (sessionId: string, email: string): StepUpState => ({
  sessionId,
  email,
  challenge: null,
  challengeExpires: null,
  passkeyAt: null,
  codeHash: null,
  codeExpires: null,
  codeSentAt: null,
  attempts: 0,
  verifiedUntil: null,
});

const passkeyFresh = (s: StepUpState, now: number) => s.passkeyAt != null && now - s.passkeyAt < PASSKEY_VALID_MS;
// A code is only ever sent within PASSKEY_VALID_MS of a passkey confirmation (canSendCode), and a new
// passkey confirmation drops it (withPasskey), so a live code always follows a recent passkey.
const codeLive = (s: StepUpState, now: number) => !!s.codeHash && s.passkeyAt != null && s.codeExpires != null && now < s.codeExpires;

export function stage(s: StepUpState | null, now: number): Stage {
  if (!s) return "passkey";
  if (s.verifiedUntil != null && now < s.verifiedUntil) return "verified";
  return passkeyFresh(s, now) || codeLive(s, now) ? "code" : "passkey";
}

export const isVerified = (s: StepUpState | null, now: number) => stage(s, now) === "verified";

// A passkey challenge was issued: remember it (one at a time).
export const withChallenge = (s: StepUpState, challenge: string, now: number): StepUpState => ({ ...s, challenge, challengeExpires: now + CHALLENGE_MS });

// The challenge to check a passkey answer against, if it's still valid.
export const pendingChallenge = (s: StepUpState | null, now: number): string | null =>
  s?.challenge && s.challengeExpires != null && now < s.challengeExpires ? s.challenge : null;

// A passkey answered the challenge: step 1 done. Any older code is dropped, so a code is always
// tied to a fresh passkey confirmation.
export const withPasskey = (s: StepUpState, now: number): StepUpState => ({
  ...s,
  challenge: null,
  challengeExpires: null,
  passkeyAt: now,
  codeHash: null,
  codeExpires: null,
  attempts: 0,
});

export type SendCheck = { ok: true } | { ok: false; error: string; retryInSec?: number };

export function canSendCode(s: StepUpState | null, now: number): SendCheck {
  if (!s || !passkeyFresh(s, now)) return { ok: false, error: "Confirm with your passkey first." };
  if (s.codeSentAt != null && now - s.codeSentAt < RESEND_MS) {
    const retryInSec = Math.ceil((RESEND_MS - (now - s.codeSentAt)) / 1000);
    return { ok: false, error: `Wait ${retryInSec} seconds before asking for another code.`, retryInSec };
  }
  return { ok: true };
}

export const withCode = (s: StepUpState, codeHash: string, now: number): StepUpState => ({ ...s, codeHash, codeExpires: now + CODE_MS, codeSentAt: now, attempts: 0 });

// Constant-time comparison of two hex strings, so a wrong guess takes as long as a nearly right one.
export function sameHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export type CodeResult = "ok" | "wrong" | "expired" | "too_many" | "no_code" | "no_passkey";

// Check a code the admin typed (already hashed by the caller with the same key).
export function checkCode(s: StepUpState | null, typedHash: string, now: number): { result: CodeResult; state: StepUpState | null } {
  if (!s || s.passkeyAt == null) return { result: "no_passkey", state: s };
  if (!s.codeHash || s.codeExpires == null) return { result: passkeyFresh(s, now) ? "no_code" : "no_passkey", state: s };
  if (now >= s.codeExpires) return { result: "expired", state: { ...s, codeHash: null, codeExpires: null } };
  if (s.attempts >= MAX_ATTEMPTS) return { result: "too_many", state: { ...s, codeHash: null, codeExpires: null } };
  if (!sameHex(s.codeHash, typedHash)) {
    const attempts = s.attempts + 1;
    // The last allowed wrong guess burns the code.
    return attempts >= MAX_ATTEMPTS ? { result: "too_many", state: { ...s, attempts, codeHash: null, codeExpires: null } } : { result: "wrong", state: { ...s, attempts } };
  }
  return {
    result: "ok",
    state: { ...s, codeHash: null, codeExpires: null, attempts: 0, challenge: null, challengeExpires: null, verifiedUntil: now + VERIFIED_MS },
  };
}

export const CODE_ERRORS: Record<Exclude<CodeResult, "ok">, string> = {
  wrong: "That code isn't right. Check the latest email and try again.",
  expired: "That code has expired. Send a new one.",
  too_many: "Too many wrong tries. Send a new code.",
  no_code: "Send yourself a code first.",
  no_passkey: "Confirm with your passkey first.",
};

// What the verification page needs to know, with nothing secret in it.
export function view(s: StepUpState | null, now: number) {
  const st = stage(s, now);
  const live = !!s && codeLive(s, now);
  return {
    stage: st,
    codeSent: st === "code" && live,
    resendInSec: s?.codeSentAt != null && now - s.codeSentAt < RESEND_MS ? Math.ceil((RESEND_MS - (now - s.codeSentAt)) / 1000) : 0,
    attemptsLeft: live ? Math.max(0, MAX_ATTEMPTS - (s?.attempts ?? 0)) : null,
    verifiedUntil: st === "verified" ? new Date(s!.verifiedUntil!).toISOString() : null,
  };
}

// The emailed code: always 6 digits, leading zeros kept.
export const isCodeShape = (v: unknown): v is string => typeof v === "string" && /^\d{6}$/.test(v.trim());
