export const DEMO_TTL_DAYS = 14;
export const DEMO_TTL_MS = DEMO_TTL_DAYS * 24 * 60 * 60 * 1000;

export const BANGKOK_DEMO_GROUP_NAME = "Bangkok Long Weekend 🇹🇭";
export const PALAWAN_DEMO_GROUP_NAME = "Palawan 8D7N · Puerto Princesa → El Nido → Coron 🇵🇭";

const DEMO_NAMES = new Set([BANGKOK_DEMO_GROUP_NAME, PALAWAN_DEMO_GROUP_NAME]);

/**
 * Returns `true` if `name` matches one of TallyBack's built-in seeded demo groups.
 */
export function isDemoGroupName(name: string): boolean {
  return DEMO_NAMES.has(name);
}

/**
 * Computes the ISO-8601 expiration timestamp (`createdAt + 14 days`) for a seeded demo group.
 */
export function demoExpiresAt(createdAtIso: string): string | null {
  const createdMs = Date.parse(createdAtIso);
  if (!Number.isFinite(createdMs)) return null;
  return new Date(createdMs + DEMO_TTL_MS).toISOString();
}

/**
 * Returns `true` once a seeded demo group has reached or passed its 14-day retention window.
 */
export function isDemoExpired(createdAtIso: string, nowMs = Date.now()): boolean {
  const createdMs = Date.parse(createdAtIso);
  if (!Number.isFinite(createdMs)) return false;
  return nowMs - createdMs >= DEMO_TTL_MS;
}

/**
 * Whole days remaining before automatic demo removal (`0` once expired).
 */
export function demoDaysLeft(createdAtIso: string, nowMs = Date.now()): number {
  const createdMs = Date.parse(createdAtIso);
  if (!Number.isFinite(createdMs)) return DEMO_TTL_DAYS;
  const remainingMs = createdMs + DEMO_TTL_MS - nowMs;
  if (remainingMs <= 0) return 0;
  return Math.max(1, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
}

/**
 * Whole days remaining computed from an already-calculated `demoExpiresAt` ISO timestamp.
 */
export function demoDaysLeftFromExpiry(expiresAtIso: string, nowMs = Date.now()): number {
  const expMs = Date.parse(expiresAtIso);
  if (!Number.isFinite(expMs)) return DEMO_TTL_DAYS;
  const remainingMs = expMs - nowMs;
  if (remainingMs <= 0) return 0;
  return Math.max(1, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
}
