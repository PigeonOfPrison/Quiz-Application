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

/** Seconds since epoch at which the token expires, or null if unreadable. */
export function tokenExpiry(token: string): number | null {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(payload)) as { exp?: number };
    return typeof exp === "number" ? exp : null;
  } catch {
    return null;
  }
}

export function isExpired(token: string) {
  const exp = tokenExpiry(token);
  return exp !== null && exp * 1000 <= Date.now();
}
