import Link from "next/link";
import type { ComponentProps } from "react";

// Small primitives. They only use token classes (bg-paper, text-ink, border-rule...),
// so changing the theme in globals.css restyles everything.

type Variant = "primary" | "ghost" | "danger";

// Hover must be visible on every surface. The ghost variant tints with ink
// (not bg-surface, which is invisible on a panel that is already surface).
const variants: Record<Variant, string> = {
  primary: "bg-accent text-accent-ink shadow-sm hover:brightness-110 hover:shadow active:brightness-95",
  ghost: "border border-rule text-ink hover:border-ink-muted hover:bg-ink/5 active:bg-ink/10",
  // For a destructive confirm: the wrong colour on any surface
  danger: "border border-wrong text-wrong hover:bg-wrong/10 active:bg-wrong/20",
};

const base =
  "interactive inline-flex items-center justify-center gap-2 rounded-token px-4 py-2 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none";

export function Button({ variant = "primary", className = "", ...props }: ComponentProps<"button"> & { variant?: Variant }) {
  return <button className={`${base} ${variants[variant]} ${className}`} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={`${base} ${variants[variant]} ${className}`} {...props} />;
}

export function Panel({ className = "", ...props }: ComponentProps<"section">) {
  return <section className={`rounded-token border border-rule bg-surface p-5 ${className}`} {...props} />;
}

export function PageTitle({ eyebrow, children }: { eyebrow?: string; children: React.ReactNode }) {
  return (
    <header className="mb-6">
      {eyebrow && <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">{eyebrow}</p>}
      <h1 className="font-serif text-3xl font-semibold leading-tight">{children}</h1>
    </header>
  );
}

export function ErrorNote({ error }: { error: unknown }) {
  if (!error) return null;
  const message = error instanceof Error ? error.message : String(error);
  return (
    <p role="alert" className="rounded-token border border-wrong px-3 py-2 text-sm text-wrong">
      {message}
    </p>
  );
}

export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="h-5 animate-pulse rounded-token bg-rule/60" />
      ))}
    </div>
  );
}

export function Field({ label, ...props }: ComponentProps<"input"> & { label: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-ink-muted">{label}</span>
      <input
        className="w-full rounded-token border border-rule bg-paper px-3 py-2 text-ink outline-none focus:border-accent"
        {...props}
      />
    </label>
  );
}
