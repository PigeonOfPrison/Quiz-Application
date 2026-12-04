import type { Session } from "@/lib/data/types";

// The JWT lives in sessionStorage: it survives reloads but not a closed tab.
// All access is wrapped because storage can throw (private mode, blocked site data).

const KEY = "qp.session";
type Listener = (s: Session | null) => void;
const listeners = new Set<Listener>();

export function readSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Session;
    return isExpired(s.token) ? null : s;
  } catch {
    return null;
  }
}

export function writeSession(s: Session | null) {
  try {
    if (s) sessionStorage.setItem(KEY, JSON.stringify(s));
    else sessionStorage.removeItem(KEY);
  } catch {
    /* storage unavailable: session lasts for this page only */
  }
  listeners.forEach((l) => l(s));
}

let signedOutOnPurpose = false;

/** Ends the session from a sign-out button. RequireAuth then skips the ?next= return path. */
export function signOut() {
  signedOutOnPurpose = true;
  writeSession(null);
}

/** True once after signOut(); resets on read. */
export function consumeSignOut(): boolean {
  const v = signedOutOnPurpose;
  signedOutOnPurpose = false;
  return v;
}

export function onSessionChange(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

function tokenClaims(token: string): Record<string, unknown> | null {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(payload)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Seconds since epoch at which the token expires, or null if unreadable. */
export function tokenExpiry(token: string): number | null {
  const exp = tokenClaims(token)?.exp;
  return typeof exp === "number" ? exp : null;
}

/** The token's roles claim, e.g. ["ROLE_USER", "ROLE_ADMIN"]. */
export function tokenRoles(token: string): string[] {
  const roles = tokenClaims(token)?.roles;
  return Array.isArray(roles) ? roles.filter((r): r is string => typeof r === "string") : [];
}

/**
 * Shows admin screens. Only a hint for the UI: question-service checks the role
 * again (from the gateway's verified X-User-Roles) on every admin call.
 */
export function isAdmin(session: { token: string } | null): boolean {
  return !!session && tokenRoles(session.token).includes("ROLE_ADMIN");
}

export function isExpired(token: string) {
  const exp = tokenExpiry(token);
  return exp !== null && exp * 1000 <= Date.now();
}
