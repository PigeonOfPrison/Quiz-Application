"use client";

import { useEffect, useState } from "react";
import type { Session } from "@/lib/data/types";
import { onSessionChange, readSession } from "@/lib/session";

/**
 * Current session, or null. `ready` is false until the first client render
 * has read storage, so static HTML and the first client render match.
 */
export function useSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setSession(readSession());
    setReady(true);
    return onSessionChange(setSession);
  }, []);

  return { session, ready };
}
