"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { consumeSignOut } from "@/lib/session";
import { useSession } from "@/lib/useSession";
import { Skeleton } from "./ui";

/** Renders children only when signed in; otherwise sends the user to /signin. */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { session, ready } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (ready && !session) {
      // After a deliberate sign-out, land on a plain /signin/ instead of returning here.
      if (consumeSignOut()) return router.replace("/signin/");
      const next = pathname + window.location.search;
      router.replace(`/signin/?next=${encodeURIComponent(next)}`);
    }
  }, [ready, session, router, pathname]);

  if (!ready || !session) return <Skeleton />;
  return <>{children}</>;
}
