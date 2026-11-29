import * as SecureStore from "expo-secure-store";

const SESSION_TOKEN_KEY = "tallyback_session_token";
const SESSION_COOKIE_KEY = "tallyback_session_cookie";
const SESSION_EMAIL_KEY = "tallyback_session_email";
const DEFAULT_ORIGIN = "https://www.tinkeryard.dev";
const REQUEST_TIMEOUT_MS = 15_000;

export interface StoredAuth {
  token?: string;
  cookie?: string;
  email: string;
}

function originFor(baseUrl: string): string {
  try {
    return new URL(baseUrl).origin;
  } catch {
    return DEFAULT_ORIGIN;
  }
}

export function authHeadersFor(auth: StoredAuth | null): Record<string, string> {
  if (!auth) return {};
  if (auth.token) return { Authorization: `Bearer ${auth.token}` };
  if (auth.cookie) return { Cookie: auth.cookie };
  return {};
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("Request timed out — check your connection and try again.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Extracts `name=value` pairs from Better Auth's `Set-Cookie` header as a fallback
 * alongside Better Auth's `set-auth-token` bearer response header.
 */
function parseCookiePairs(setCookieHeader: string | null): string {
  if (!setCookieHeader) return "";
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

export async function getStoredAuth(): Promise<StoredAuth | null> {
  const [token, cookie, email] = await Promise.all([
    SecureStore.getItemAsync(SESSION_TOKEN_KEY),
    SecureStore.getItemAsync(SESSION_COOKIE_KEY),
    SecureStore.getItemAsync(SESSION_EMAIL_KEY),
  ]);
  if (!email || (!token && !cookie)) return null;
  return {
    token: token || undefined,
    cookie: cookie || undefined,
    email,
  };
}

export async function clearStoredAuth(): Promise<void> {
  await Promise.all([
    SecureStore.deleteItemAsync(SESSION_TOKEN_KEY),
    SecureStore.deleteItemAsync(SESSION_COOKIE_KEY),
    SecureStore.deleteItemAsync(SESSION_EMAIL_KEY),
  ]);
}

export async function requestEmailOtp(baseUrl: string, email: string): Promise<void> {
  const origin = originFor(baseUrl);
  const res = await fetchWithTimeout(`${origin}/api/auth/email-otp/send-verification-otp`, {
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

export async function verifyEmailOtp(baseUrl: string, email: string, otp: string): Promise<StoredAuth> {
  const origin = originFor(baseUrl);
  const cleanEmail = email.trim().toLowerCase();
  const res = await fetchWithTimeout(`${origin}/api/auth/sign-in/email-otp`, {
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

  const token = res.headers.get("set-auth-token")?.trim() || "";
  const cookie = parseCookiePairs(res.headers.get("set-cookie"));
  if (!token && !cookie) {
    throw new Error("Signed in, but no session token was returned by the server.");
  }

  await Promise.all([
    token ? SecureStore.setItemAsync(SESSION_TOKEN_KEY, token) : SecureStore.deleteItemAsync(SESSION_TOKEN_KEY),
    cookie ? SecureStore.setItemAsync(SESSION_COOKIE_KEY, cookie) : SecureStore.deleteItemAsync(SESSION_COOKIE_KEY),
    SecureStore.setItemAsync(SESSION_EMAIL_KEY, cleanEmail),
  ]);

  return {
    token: token || undefined,
    cookie: cookie || undefined,
    email: cleanEmail,
  };
}

export async function signOutLive(baseUrl: string): Promise<void> {
  const stored = await getStoredAuth();
  const origin = originFor(baseUrl);
  const headers = authHeadersFor(stored);
  if (Object.keys(headers).length > 0) {
    await fetchWithTimeout(`${origin}/api/auth/sign-out`, {
      method: "POST",
      credentials: "omit",
      headers: {
        Origin: origin,
        ...headers,
      },
    }).catch(() => undefined);
  }
  await clearStoredAuth();
}
