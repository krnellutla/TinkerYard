import "server-only";
import { NextResponse } from "next/server";
import { accessFor, readStepUp } from "./access";
import { isVerified, type StepUpState } from "./adminStepUp";
import { ensureAuthTables, getAuth } from "./auth";
import { appLabel, can, type AppId } from "./policy";

// What the apps' API routes use to find out who is asking.

export interface User {
  id: string;
  email: string;
}

export { ownerOf, type Owner } from "./owner";

let warned = false;

// The signed-in user and their session id, or null. If sign-in isn't working on this server,
// everyone counts as signed out: free features keep working and costly ones stay locked.
export async function signedInSession(req: Request): Promise<{ user: User; sessionId: string } | null> {
  try {
    await ensureAuthTables();
    const s = await getAuth().api.getSession({ headers: req.headers });
    return s ? { user: { id: s.user.id, email: s.user.email }, sessionId: s.session.id } : null;
  } catch (e) {
    if (!warned) console.error("sign-in unavailable, treating requests as signed out:", e instanceof Error ? e.message : e);
    warned = true;
    return null;
  }
}

export async function signedInUser(req: Request): Promise<User | null> {
  return (await signedInSession(req))?.user ?? null;
}

// The reply for "you need to sign in for this". The page shows the message and opens the sign-in box.
export function signInRequired(what: string) {
  return NextResponse.json({ error: `Sign in to ${what}.`, code: "sign_in" }, { status: 401 });
}

// The check every app route starts with: signed in (401 otherwise) and allowed to use this app
// (403 otherwise: not granted, suspended, or removed since signing in). Returns the user, or the reply to send.
export async function appUser(req: Request, app: AppId): Promise<User | Response> {
  const user = await signedInUser(req);
  if (!user) return signInRequired(`use ${appLabel(app)}`);
  if (!can(await accessFor(user.email), { type: "app:use", app }))
    return NextResponse.json({ error: `You don't have access to ${appLabel(app)}. Ask an admin to add it.`, code: "no_access" }, { status: 403 });
  return user;
}

export const NOT_DASHBOARD_ADMIN = "The admin dashboard is only for admins named in ADMIN_EMAILS.";

// For the admin dashboard's routes, three checks: signed in (401), named in ADMIN_EMAILS (403
// no_access), and the two-step check passed on this very session (403 admin_2fa: the page then
// shows the passkey + email code screen, adminMfa.ts).
export async function adminUser(req: Request): Promise<User | Response> {
  const s = await signedInSession(req);
  if (!s) return signInRequired("open the admin dashboard");
  if (!can(await accessFor(s.user.email), { type: "admin:dashboard" })) return NextResponse.json({ error: NOT_DASHBOARD_ADMIN, code: "no_access" }, { status: 403 });
  const state = (await readStepUp(s.sessionId)) as StepUpState | null;
  if (!isVerified(state, Date.now()))
    return NextResponse.json({ error: "Confirm it's you to open the admin dashboard.", code: "admin_2fa" }, { status: 403 });
  return s.user;
}
