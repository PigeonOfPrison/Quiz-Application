"use client";

import { useEffect, useRef, useState } from "react";
import { setThemeChoice, THEMES, toggleMode, useTheme, type ThemeChoice } from "@/lib/theme";
import type { ThemeMeta } from "@/lib/themes";

// Raw hex in this file is deliberate: previews show OTHER themes, so they can't use the current tokens.

const GROUPS = ["Originals", "Editor themes"] as const;

function Swatch({ p }: { p: ThemeMeta["preview"] }) {
  return (
    <span className="flex h-6 w-10 shrink-0 overflow-hidden rounded border border-rule" aria-hidden>
      <span className="flex-1" style={{ background: p[0] }} />
      <span className="w-2" style={{ background: p[3] }} />
      <span className="w-2" style={{ background: p[4] }} />
    </span>
  );
}

function SystemSwatch() {
  return (
    <span className="flex h-6 w-10 shrink-0 overflow-hidden rounded border border-rule" aria-hidden>
      <span className="flex-1" style={{ background: "#f7f4ec" }} />
      <span className="flex-1" style={{ background: "#141518" }} />
    </span>
  );
}

/** Sun/moon button: flips between your last light and last dark theme. */
export function ModeToggle() {
  const { mode, ready } = useTheme();
  const dark = mode === "dark";
  return (
    <button
      onClick={toggleMode}
      className="interactive flex h-9 w-9 items-center justify-center rounded-token border border-rule text-ink-muted hover:border-ink-muted hover:bg-ink/5 hover:text-ink"
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      title={dark ? "Light theme" : "Dark theme"}
    >
      {ready &&
        (dark ? (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
          </svg>
        ))}
    </button>
  );
}

function Row({
  id,
  name,
  blurb,
  swatch,
  selected,
  onPick,
}: {
  id: ThemeChoice;
  name: string;
  blurb: string;
  swatch: React.ReactNode;
  selected: boolean;
  onPick?: () => void;
}) {
  return (
    <li>
      <button
        role="option"
        aria-selected={selected}
        aria-label={`${name} theme: ${blurb}`}
        onClick={() => {
          setThemeChoice(id);
          onPick?.();
        }}
        className={`interactive flex w-full items-center gap-3 rounded-token px-3 py-1.5 text-left hover:bg-ink/5 ${
          selected ? "ring-1 ring-accent" : ""
        }`}
      >
        {swatch}
        <span className="min-w-0">
          <span className="block text-sm font-medium text-ink">{name}</span>
          <span className="block truncate text-xs text-ink-muted">{blurb}</span>
        </span>
      </button>
    </li>
  );
}

/** Compact grouped list: System, Originals, Editor themes. Used in the header menu. */
export function ThemeList({ onPick }: { onPick?: () => void }) {
  const { choice } = useTheme();
  return (
    <div role="listbox" aria-label="Theme" className="space-y-3">
      <ul>
        <Row
          id="system"
          name="System"
          blurb="Exam Hall by day, Graphite by night"
          swatch={<SystemSwatch />}
          selected={choice === "system"}
          onPick={onPick}
        />
      </ul>
      {GROUPS.map((g) => (
        <div key={g}>
          <p className="px-3 pb-1 font-mono text-[11px] uppercase tracking-widest text-ink-muted">{g}</p>
          <ul>
            {THEMES.filter((t) => t.group === g).map((t) => (
              <Row
                key={t.id}
                id={t.id}
                name={t.name}
                blurb={t.blurb}
                swatch={<Swatch p={t.preview} />}
                selected={choice === t.id}
                onPick={onPick}
              />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Mini page drawn in a theme's own colours, so themes can be compared side by side. */
function ThemeCard({ t, selected }: { t: ThemeMeta; selected: boolean }) {
  const [paper, surface, ink, accent, mark] = t.preview;
  return (
    <button
      role="option"
      aria-selected={selected}
      aria-label={`${t.name} theme: ${t.blurb}`}
      onClick={() => setThemeChoice(t.id)}
      className={`interactive group overflow-hidden rounded-token border text-left hover:-translate-y-0.5 hover:shadow-md ${
        selected ? "border-accent ring-2 ring-accent" : "border-rule hover:border-ink-muted"
      }`}
    >
      <div className="p-3" style={{ background: paper }} aria-hidden>
        <div className="rounded p-2.5" style={{ background: surface }}>
          <div className="mb-2 flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: mark }} />
            <span className="h-1.5 w-10 rounded" style={{ background: ink, opacity: 0.5 }} />
          </div>
          <div className="h-2 w-4/5 rounded" style={{ background: ink }} />
          <div className="mt-1.5 h-2 w-3/5 rounded" style={{ background: ink, opacity: 0.7 }} />
          <div className="mt-3 flex gap-1.5">
            <span className="h-4 w-12 rounded" style={{ background: accent }} />
            <span className="h-4 w-8 rounded border" style={{ borderColor: ink, opacity: 0.4 }} />
          </div>
        </div>
      </div>
      <div className="border-t border-rule bg-surface px-3 py-2">
        <p className="text-sm font-medium text-ink">
          {t.name} <span className="font-normal text-ink-muted">· {t.mode}</span>
        </p>
        <p className="truncate text-xs text-ink-muted">{t.blurb}</p>
      </div>
    </button>
  );
}

/** Grid of preview cards, grouped. Used on the profile page. */
export function ThemeGallery() {
  const { choice } = useTheme();
  return (
    <div className="space-y-6">
      <button
        onClick={() => setThemeChoice("system")}
        aria-pressed={choice === "system"}
        className={`interactive flex items-center gap-3 rounded-token border px-4 py-2 text-sm hover:bg-ink/5 ${
          choice === "system" ? "border-accent ring-2 ring-accent" : "border-rule"
        }`}
      >
        <SystemSwatch />
        Follow system: Exam Hall by day, Graphite by night
      </button>
      {GROUPS.map((g) => (
        <section key={g}>
          <h3 className="mb-3 font-mono text-xs uppercase tracking-widest text-ink-muted">{g}</h3>
          <div role="listbox" aria-label={g} className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {THEMES.filter((t) => t.group === g).map((t) => (
              <ThemeCard key={t.id} t={t} selected={choice === t.id} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/** Header popover with the grouped theme list. */
export function ThemeMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="interactive flex h-9 items-center gap-2 rounded-token border border-rule px-3 text-sm text-ink-muted hover:border-ink-muted hover:bg-ink/5 hover:text-ink"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <circle cx="13.5" cy="6.5" r="1.5" />
          <circle cx="17.5" cy="10.5" r="1.5" />
          <circle cx="8.5" cy="7.5" r="1.5" />
          <circle cx="6.5" cy="12.5" r="1.5" />
          <path d="M12 2a10 10 0 1 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4A5.6 5.6 0 0 0 22 10c0-4.4-4.5-8-10-8z" />
        </svg>
        Theme
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-2 max-h-[75vh] w-80 overflow-y-auto rounded-token border border-rule bg-surface p-2 shadow-lg">
          <ThemeList onPick={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}
