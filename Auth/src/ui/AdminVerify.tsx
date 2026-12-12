"use client";

import { startAuthentication } from "@simplewebauthn/browser";
import { Loading } from "@ui/ProgressRing";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPasskey } from "./Passkeys";
import { KeyIcon, passkeysSupported } from "./SignIn";

// The admin dashboard's two-step check, shown in place of /admin until it's passed on this session:
//   1. confirm with one of your passkeys
//   2. type the 6-digit code that step 1 emails you
// The rules and limits live on the server (adminStepUp.ts, adminMfa.ts); this page only asks.

interface Status {
  email: string;
  hasPasskey: boolean;
  stage: "passkey" | "code" | "verified";
  codeSent: boolean;
  resendInSec: number;
  attemptsLeft: number | null;
}

async function ask(method: "GET" | "POST", body?: object) {
  const r = await fetch("/api/admin/verify", {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error ?? `Something went wrong (${r.status}).`), { code: j.code as string | undefined });
  return j;
}

const button = "flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-ink font-medium text-white active:scale-[.99] disabled:opacity-40";

export function AdminVerify({ onVerified }: { onVerified: () => void }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(0);
  const codeBox = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    try {
      const s = (await ask("GET")) as Status;
      if (s.stage === "verified") return onVerified();
      setStatus(s);
      setWait(s.resendInSec);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [onVerified]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Count down to "Send a new code".
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  useEffect(() => {
    if (status?.stage === "code") codeBox.current?.focus();
  }, [status?.stage]);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const addPasskey = () =>
    run(async () => {
      const e = await createPasskey();
      if (e) throw new Error(e);
      if (e === "") return; // cancelled
      await refresh();
    });

  const confirmPasskey = () =>
    run(async () => {
      const options = await ask("POST", { step: "passkey-options" });
      let response;
      try {
        response = await startAuthentication({ optionsJSON: options });
      } catch (e) {
        const name = e instanceof Error ? e.name : "";
        throw new Error(name === "NotAllowedError" || name === "AbortError" ? "The passkey prompt was closed. Try again when you're ready." : "This device couldn't use a passkey. Try the device where you created it.");
      }
      const s = await ask("POST", { step: "passkey", response });
      setStatus((old) => (old ? { ...old, ...s } : old));
      setWait(s.resendInSec ?? 30);
      setCode("");
    });

  const sendCode = () =>
    run(async () => {
      const s = await ask("POST", { step: "send-code" });
      setStatus((old) => (old ? { ...old, ...s } : old));
      setWait(s.resendInSec ?? 30);
      setCode("");
    });

  const checkCode = () =>
    run(async () => {
      try {
        await ask("POST", { step: "code", code });
        onVerified();
      } catch (e) {
        setCode("");
        // Show the tries left, or the right step again if the code is used up or the passkey step timed out.
        await refresh();
        throw e;
      }
    });

  if (!status)
    return (
      <main className="mx-auto max-w-md px-4 pt-10">
        {error ? <p className="rounded-xl bg-bad-soft p-3 text-sm text-bad">{error}</p> : <Loading label="Checking your admin session" expectedMs={800} />}
      </main>
    );

  const onCode = status.stage === "code";
  return (
    <main className="mx-auto max-w-md space-y-5 px-4 pb-24 pt-8">
      <header className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-wide text-muted">Admin dashboard</p>
        <h1 className="text-2xl font-semibold">Confirm it&apos;s you</h1>
        <p className="text-sm text-muted">
          Two checks for <span className="font-medium text-ink">{status.email}</span>: your passkey, then a code we email you. The dashboard then stays open on this device for 12 hours.
        </p>
      </header>

      <ol className="space-y-3">
        <li className={`rounded-2xl border bg-card p-4 ${onCode ? "border-line" : "border-ink"}`}>
          <div className="flex items-center gap-3">
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${onCode ? "bg-good-soft text-good" : "bg-ink text-white"}`}>{onCode ? "✓" : "1"}</span>
            <div className="min-w-0">
              <p className="font-medium">Passkey</p>
              <p className="text-xs text-muted">{onCode ? "Confirmed on this device." : "Face ID, Touch ID, Windows Hello or a security key."}</p>
            </div>
          </div>
          {!onCode &&
            (!passkeysSupported() ? (
              <p className="mt-3 text-sm text-bad">This browser can&apos;t use passkeys. Open the admin dashboard on a device with one.</p>
            ) : status.hasPasskey ? (
              <button onClick={confirmPasskey} disabled={busy} className={`${button} mt-3`}>
                <KeyIcon /> {busy ? "Waiting for your passkey…" : "Confirm with passkey"}
              </button>
            ) : (
              <div className="mt-3 space-y-2">
                <p className="text-sm text-muted">Your account doesn&apos;t have a passkey yet. Add one on this device to continue; you&apos;ll use it here every time.</p>
                <button onClick={addPasskey} disabled={busy} className={button}>
                  <KeyIcon /> {busy ? "Creating passkey…" : "Add a passkey"}
                </button>
              </div>
            ))}
        </li>

        <li className={`rounded-2xl border bg-card p-4 ${onCode ? "border-ink" : "border-line opacity-60"}`}>
          <div className="flex items-center gap-3">
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${onCode ? "bg-ink text-white" : "bg-paper text-muted"}`}>2</span>
            <div className="min-w-0">
              <p className="font-medium">Email code</p>
              <p className="text-xs text-muted">{onCode && status.codeSent ? `Sent to ${status.email}. It works for 10 minutes.` : "Sent after the passkey check."}</p>
            </div>
          </div>
          {onCode && (
            <form
              className="mt-3 space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (code.length === 6) checkCode();
              }}
            >
              <label htmlFor="admin-code" className="sr-only">
                6-digit code
              </label>
              <input
                id="admin-code"
                ref={codeBox}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="123456"
                className="w-full rounded-xl border border-line bg-card px-3 py-3 text-center font-mono text-2xl tracking-[0.4em] outline-none focus:border-ink"
              />
              <button type="submit" disabled={busy || code.length !== 6} className={button}>
                {busy ? "Checking…" : "Open the dashboard"}
              </button>
              <button type="button" onClick={sendCode} disabled={busy || wait > 0} className="w-full py-2 text-sm text-muted underline underline-offset-4 disabled:no-underline disabled:opacity-60">
                {wait > 0 ? `Send a new code in ${wait}s` : status.codeSent ? "Send a new code" : "Send the code"}
              </button>
              {status.attemptsLeft != null && status.attemptsLeft < 5 && <p className="text-center text-xs text-muted">{status.attemptsLeft} tries left for this code.</p>}
            </form>
          )}
        </li>
      </ol>

      {error && (
        <p role="alert" className="rounded-xl bg-bad-soft p-3 text-sm text-bad">
          {error}
        </p>
      )}
    </main>
  );
}
