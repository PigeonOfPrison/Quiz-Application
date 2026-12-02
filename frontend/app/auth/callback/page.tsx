"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ButtonLink, ErrorNote, PageTitle } from "@/components/ui";
import { writeSession } from "@/lib/session";

/**
 * auth-service redirects here after Google/GitHub sign-in with
 * #token=…&username=… (or #error=…). The fragment never reaches a server.
 */
export default function OAuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    // Drop the token from the address bar and history right away
    window.history.replaceState(null, "", window.location.pathname);

    const token = params.get("token");
    if (!token) {
      setError(params.get("error") ?? "Sign-in did not complete.");
      return;
    }
    writeSession({ token, username: params.get("username") ?? "" });

    let next = "/";
    try {
      next = sessionStorage.getItem("qp.next") || "/";
      sessionStorage.removeItem("qp.next");
    } catch {}
    router.replace(next);
  }, [router]);

  return (
    <div className="mx-auto max-w-sm">
      <PageTitle eyebrow="Signing in">{error ? "That didn't work" : "One moment…"}</PageTitle>
      {error && (
        <div className="space-y-4">
          <ErrorNote error={error} />
          <ButtonLink href="/signin/">Back to sign in</ButtonLink>
        </div>
      )}
    </div>
  );
}
