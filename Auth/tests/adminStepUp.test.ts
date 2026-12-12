import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canSendCode,
  CHALLENGE_MS,
  checkCode,
  CODE_MS,
  emptyState,
  isCodeShape,
  MAX_ATTEMPTS,
  PASSKEY_VALID_MS,
  pendingChallenge,
  RESEND_MS,
  sameHex,
  stage,
  VERIFIED_MS,
  view,
  withChallenge,
  withCode,
  withPasskey,
} from "../src/adminStepUp";

const T = 1_800_000_000_000;
const start = () => emptyState("sess-1", "owner@example.com");

test("admin step-up: passkey, then email code, then the dashboard opens for 12 hours on this session", () => {
  let s = start();
  assert.equal(stage(null, T), "passkey");
  assert.equal(stage(s, T), "passkey");
  assert.deepEqual(canSendCode(s, T), { ok: false, error: "Confirm with your passkey first." });

  s = withChallenge(s, "chal", T);
  assert.equal(pendingChallenge(s, T + CHALLENGE_MS - 1), "chal");
  assert.equal(pendingChallenge(s, T + CHALLENGE_MS), null, "an unanswered prompt expires");

  s = withPasskey(s, T + 1000);
  assert.equal(stage(s, T + 1000), "code");
  assert.equal(s.challenge, null, "the challenge is single-use");
  assert.deepEqual(canSendCode(s, T + 1000), { ok: true });

  s = withCode(s, "aa11", T + 2000);
  assert.equal(view(s, T + 2000).codeSent, true);
  const { result, state } = checkCode(s, "aa11", T + 3000);
  assert.equal(result, "ok");
  assert.equal(stage(state, T + 3000), "verified");
  assert.equal(stage(state, T + 3000 + VERIFIED_MS - 1), "verified");
  assert.equal(stage(state, T + 3000 + VERIFIED_MS), "passkey", "after 12 hours, both steps again");
  assert.equal(state!.codeHash, null, "a code works once");
});

test("admin step-up: a code needs a recent passkey to be sent, then gets its full 10 minutes", () => {
  let s = withPasskey(start(), T);
  s = withCode(s, "aa11", T);
  assert.equal(canSendCode(s, T + RESEND_MS - 1).ok, false, "one email every 30 seconds");
  // Resent 5 minutes after the passkey: it still works 10 minutes after sending, past the passkey window.
  s = withCode(s, "cc33", T + 5 * 60_000);
  const late = T + 5 * 60_000 + CODE_MS - 1;
  assert.ok(late > T + PASSKEY_VALID_MS);
  assert.equal(stage(s, late), "code");
  assert.equal(checkCode(s, "cc33", late).result, "ok");
  // Once the passkey window has closed, no new code can be sent and, when the code is gone, step 1 shows again.
  assert.equal(canSendCode(s, T + PASSKEY_VALID_MS).ok, false);
  assert.equal(stage(s, T + 5 * 60_000 + CODE_MS), "passkey");
  // A new passkey confirmation drops any older code.
  const again = withPasskey(s, T + 1);
  assert.equal(again.codeHash, null);
  assert.equal(checkCode(again, "cc33", T + 2).result, "no_code");
});

test("admin step-up: wrong codes run out, and expired codes stop working", () => {
  let s = withCode(withPasskey(start(), T), "aa11", T);
  for (let i = 1; i < MAX_ATTEMPTS; i++) {
    const r = checkCode(s, "bb22", T + i);
    assert.equal(r.result, "wrong");
    s = r.state!;
  }
  assert.equal(view(s, T + 10).attemptsLeft, 1);
  const last = checkCode(s, "bb22", T + 10);
  assert.equal(last.result, "too_many");
  assert.equal(checkCode(last.state, "aa11", T + 11).result, "no_code", "the right code no longer works after too many tries");

  const fresh = withCode(withPasskey(start(), T), "aa11", T);
  assert.equal(checkCode(fresh, "aa11", T + CODE_MS).result, "expired");
});

test("admin step-up: code shape and constant-time compare", () => {
  assert.equal(isCodeShape("012345"), true);
  assert.equal(isCodeShape(" 012345 "), true);
  for (const bad of ["12345", "1234567", "12a456", 123456, null]) assert.equal(isCodeShape(bad), false);
  assert.equal(sameHex("ab12", "ab12"), true);
  assert.equal(sameHex("ab12", "ab13"), false);
  assert.equal(sameHex("ab12", "ab1"), false);
});
