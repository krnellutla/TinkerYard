import * as SecureStore from "expo-secure-store";

const SESSION_COOKIE_KEY = "tallyback_session_cookie";
const SESSION_EMAIL_KEY = "tallyback_session_email";

function originFor(baseUrl: string): string {
  try {
    return new URL(baseUrl).origin;
  } catch {
    return "https://tinkeryard.dev";
  }
}

/**
 * Extracts `name=value` pairs from Better Auth's `Set-Cookie` header so React Native
 * sends the exact signed session cookie without relying on browser cookie jars.
 */
function parseCookiePairs(setCookieHeader: string | null): string {
  if (!setCookieHeader) return "";
  // Split cookie directives carefully when multiple cookies arrive comma-separated
  const candidates = setCookieHeader.split(/,(?=[^;,=\s]+=[^;,]+)/g);
  const pairs: string[] = [];
  for (const raw of candidates) {
    const firstSegment = raw.split(";")[0]?.trim();
    if (firstSegment && firstSegment.includes("=")) {
      pairs.push(firstSegment);
    }
  }
  return pairs.join("; ");
}

export async function getStoredAuth(): Promise<{ cookie: string; email: string } | null> {
  const cookie = await SecureStore.getItemAsync(SESSION_COOKIE_KEY);
  const email = await SecureStore.getItemAsync(SESSION_EMAIL_KEY);
  if (!cookie || !email) return null;
  return { cookie, email };
}

export async function clearStoredAuth(): Promise<void> {
  await SecureStore.deleteItemAsync(SESSION_COOKIE_KEY);
  await SecureStore.deleteItemAsync(SESSION_EMAIL_KEY);
}

export async function requestEmailOtp(baseUrl: string, email: string): Promise<void> {
  const origin = originFor(baseUrl);
  const res = await fetch(`${origin}/api/auth/email-otp/send-verification-otp`, {
    method: "POST",
    credentials: "omit",
    headers: {
      "Content-Type": "application/json",
      Origin: origin,
    },
    body: JSON.stringify({ email: email.trim().toLowerCase(), type: "sign-in" }),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => null);
    throw new Error(errBody?.message ?? `Could not send code (${res.status})`);
  }
}

export async function verifyEmailOtp(baseUrl: string, email: string, otp: string): Promise<{ cookie: string; email: string }> {
  const origin = originFor(baseUrl);
  const cleanEmail = email.trim().toLowerCase();
  const res = await fetch(`${origin}/api/auth/sign-in/email-otp`, {
    method: "POST",
    credentials: "omit",
    headers: {
      "Content-Type": "application/json",
      Origin: origin,
    },
    body: JSON.stringify({ email: cleanEmail, otp: otp.trim() }),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => null);
    throw new Error(errBody?.message ?? `Invalid or expired code (${res.status})`);
  }

  const cookie = parseCookiePairs(res.headers.get("set-cookie"));
  if (!cookie) {
    throw new Error("Signed in, but no session cookie was returned by the server.");
  }

  await SecureStore.setItemAsync(SESSION_COOKIE_KEY, cookie);
  await SecureStore.setItemAsync(SESSION_EMAIL_KEY, cleanEmail);
  return { cookie, email: cleanEmail };
}

export async function signOutLive(baseUrl: string): Promise<void> {
  const stored = await getStoredAuth();
  const origin = originFor(baseUrl);
  if (stored?.cookie) {
    await fetch(`${origin}/api/auth/sign-out`, {
      method: "POST",
      credentials: "omit",
      headers: {
        Origin: origin,
        Cookie: stored.cookie,
      },
    }).catch(() => undefined);
  }
  await clearStoredAuth();
}
