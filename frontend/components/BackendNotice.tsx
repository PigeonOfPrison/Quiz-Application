"use client";

import { useEffect, useState } from "react";
import { API_URL, BACKEND_UNREACHABLE } from "@/lib/data";
import { switchDataMode, useDataMode } from "@/lib/useDataMode";
import { Button } from "./ui";

/**
 * When the gateway can't be reached, offers demo mode (sample data in this
 * browser) instead of a site full of "Can't reach the server" errors.
 */
export function BackendNotice() {
  const mode = useDataMode();
  const [unreachable, setUnreachable] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const on = () => setUnreachable(true);
    window.addEventListener(BACKEND_UNREACHABLE, on);
    return () => window.removeEventListener(BACKEND_UNREACHABLE, on);
  }, []);

  if (mode !== "spring" || !unreachable || dismissed) return null;
  return (
    <div role="status" className="border-b border-review bg-review/10">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 text-sm sm:px-6 lg:px-8">
        <p className="min-w-0 flex-1">
          Can&apos;t reach the server at <span className="font-mono">{API_URL}</span>. You can look around with
          sample data instead: it stays in this browser.
        </p>
        <Button className="px-3 py-1.5" onClick={() => switchDataMode("demo")}>
          Try the demo
        </Button>
        <Button variant="ghost" className="px-3 py-1.5" onClick={() => setDismissed(true)}>
          Dismiss
        </Button>
      </div>
    </div>
  );
}
