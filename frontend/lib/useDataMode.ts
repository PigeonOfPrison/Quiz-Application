"use client";

import { useEffect, useState } from "react";
import { dataMode, demoOnly, setDataMode, type DataMode } from "@/lib/data";

/**
 * The current backend mode for rendering. Until mounted it reports the build's
 * default, so static HTML and the first client render match.
 */
export function useDataMode(): DataMode {
  const [mode, setMode] = useState<DataMode>(demoOnly ? "demo" : "spring");
  useEffect(() => setMode(dataMode()), []);
  return mode;
}

/** Switches backend, then reloads at `to` so every cached query starts over. */
export function switchDataMode(mode: DataMode, to = "/signin/") {
  setDataMode(mode);
  window.location.assign(to);
}
