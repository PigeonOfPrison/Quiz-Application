import { writeSession } from "@/lib/session";
import { demoDataSource } from "./demo";
import { springDataSource } from "./spring";
import type { DataSource } from "./types";

/**
 * Which backend the screens talk to.
 * - "spring": the Spring gateway at NEXT_PUBLIC_API_URL (the default).
 * - "demo":   everything in the browser, seeded with sample data (lib/data/demo).
 * NEXT_PUBLIC_DATA_SOURCE=demo fixes the site to demo at build time (static hosting
 * with no backend, e.g. Cloudflare Pages). Otherwise a visitor can switch to demo
 * themselves (the offer appears when the gateway can't be reached), stored per browser.
 * The static + Supabase "product" adapter for the GATE site will slot in here too.
 */
export type DataMode = "spring" | "demo";

const BUILD_SOURCE = process.env.NEXT_PUBLIC_DATA_SOURCE ?? "spring";
const MODE_KEY = "qp.dataMode";

/** True when the build only offers demo mode. */
export const demoOnly = BUILD_SOURCE === "demo";

export function dataMode(): DataMode {
  if (demoOnly) return "demo";
  try {
    return localStorage.getItem(MODE_KEY) === "demo" ? "demo" : "spring";
  } catch {
    return "spring";
  }
}

/**
 * Switches backend for this browser and signs out (a demo session means nothing to
 * the gateway and vice versa). The caller reloads, so every cached query starts over.
 */
export function setDataMode(mode: DataMode) {
  try {
    if (mode === "demo") localStorage.setItem(MODE_KEY, "demo");
    else localStorage.removeItem(MODE_KEY);
  } catch {}
  writeSession(null);
}

const sources: Record<DataMode, DataSource> = { spring: springDataSource, demo: demoDataSource };

/** Screens import this and never choose a backend themselves. Resolved on every call. */
export const data: DataSource = new Proxy({} as DataSource, {
  get: (_target, method: keyof DataSource) => sources[dataMode()][method],
});

export * from "./types";
export { ApiError, API_URL, BACKEND_UNREACHABLE } from "./http";
export { resetDemoData } from "./demo/store";
