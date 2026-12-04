"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isAdmin } from "@/lib/session";
import { useDataMode } from "@/lib/useDataMode";
import { useSession } from "@/lib/useSession";
import { ModeToggle, ThemeMenu } from "./ThemeControls";

const links = [
  { href: "/quizzes/", label: "Quizzes" },
  { href: "/dashboard/", label: "Dashboard" },
  { href: "/revise/", label: "Revise" },
  { href: "/create/", label: "Create" },
];

export function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join("") || "?"
  );
}

export function SiteHeader() {
  const { session, ready } = useSession();
  const mode = useDataMode();
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-10 border-b border-rule bg-paper/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <Link href="/" className="font-serif text-xl font-semibold">
            DotAim<span className="text-mark">.</span>
          </Link>
          {mode === "demo" && (
            <Link
              href="/profile/#demo"
              title="Demo mode: sample data, stored in this browser"
              className="interactive rounded-token border border-review px-1.5 py-0.5 font-mono text-xs uppercase tracking-widest text-review hover:bg-review/10"
            >
              Demo
            </Link>
          )}
        </div>
        <nav className="flex gap-1 text-sm">
          {[...links, ...(isAdmin(session) ? [{ href: "/admin/", label: "Admin" }] : [])].map((l) => {
            const active = pathname?.startsWith(l.href.slice(0, -1));
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`interactive rounded-token px-3 py-1.5 ${
                  active ? "bg-ink/8 text-ink" : "text-ink-muted hover:bg-ink/5 hover:text-ink"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-2 text-sm">
          <ThemeMenu />
          <ModeToggle />
          {/* Sign out lives on the profile page */}
          {ready &&
            (session ? (
              <Link
                href="/profile/"
                aria-label="Your profile"
                aria-current={pathname?.startsWith("/profile") ? "page" : undefined}
                className="interactive flex items-center gap-2 rounded-token border border-rule py-1 pr-3 pl-1 hover:border-ink-muted hover:bg-ink/5"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-ink">
                  {initials(session.username)}
                </span>
                <span className="hidden max-w-40 truncate sm:inline">{session.username}</span>
              </Link>
            ) : (
              <Link
                href="/signin/"
                className="interactive rounded-token bg-accent px-3 py-1.5 text-accent-ink hover:brightness-110"
              >
                Sign in
              </Link>
            ))}
        </div>
      </div>
    </header>
  );
}
