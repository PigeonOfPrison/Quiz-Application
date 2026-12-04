"use client";

import { useEffect, useState } from "react";
import { THEME_KEY, THEMES, type ThemeChoice, type ThemeId } from "./themes";

export { THEMES, type ThemeChoice, type ThemeId };

// Theme choice is a per-browser convenience, so it lives in localStorage.
// Every access is wrapped: storage can be blocked, and the site must still render.

const KEY = THEME_KEY;
const LAST_LIGHT = "qp.theme.light";
const LAST_DARK = "qp.theme.dark";
const EVENT = "qp-theme-change";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

const isTheme = (v: string | null): v is ThemeId => THEMES.some((t) => t.id === v);

export function getThemeChoice(): ThemeChoice {
  const v = read(KEY);
  return isTheme(v) ? v : "system";
}

function systemIsDark() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;
}

/** The theme actually showing, resolving "system". */
export function effectiveTheme(choice: ThemeChoice): ThemeId {
  if (choice !== "system") return choice;
  return systemIsDark() ? "graphite" : "exam-hall";
}

export function setThemeChoice(choice: ThemeChoice) {
  if (choice === "system") {
    write(KEY, null);
    document.documentElement.removeAttribute("data-theme");
  } else {
    write(KEY, choice);
    document.documentElement.setAttribute("data-theme", choice);
    const mode = THEMES.find((t) => t.id === choice)!.mode;
    write(mode === "dark" ? LAST_DARK : LAST_LIGHT, choice);
  }
  window.dispatchEvent(new Event(EVENT));
}

/** True when this browser has an explicit theme saved (not "system"). */
export function hasStoredTheme(): boolean {
  return isTheme(read(KEY));
}

export const isThemeId = isTheme;

/** Runs `cb` whenever this tab's theme choice changes. Returns an unsubscribe function. */
export function onThemeChange(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

/** Light/dark button: swap to the last-used theme of the other mode. */
export function toggleMode() {
  const current = THEMES.find((t) => t.id === effectiveTheme(getThemeChoice()))!;
  if (current.mode === "dark") {
    const last = read(LAST_LIGHT);
    setThemeChoice(isTheme(last) ? last : "exam-hall");
  } else {
    const last = read(LAST_DARK);
    setThemeChoice(isTheme(last) ? last : "graphite");
  }
}

export function useTheme() {
  const [choice, setChoice] = useState<ThemeChoice>("system");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => setChoice(getThemeChoice());
    sync();
    setReady(true);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    window.addEventListener(EVENT, sync);
    mq.addEventListener("change", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      mq.removeEventListener("change", sync);
    };
  }, []);

  const active = ready ? effectiveTheme(choice) : null;
  const mode = active ? THEMES.find((t) => t.id === active)!.mode : null;
  return { choice, active, mode, ready };
}
