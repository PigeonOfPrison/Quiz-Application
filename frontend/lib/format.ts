/**
 * A score in marks, as short as it can be: 7, 6.67, 1.5, −0.33 (with a true minus sign).
 * Negative marking gives thirds, so scores are decimals rounded to 2 places by the backend.
 */
export function formatScore(n: number): string {
  const abs = Math.abs(n);
  const text = Number.isInteger(abs) ? String(abs) : abs.toFixed(2).replace(/0$/, "");
  return n < 0 ? `−${text}` : text;
}

/** Seconds as m:ss, or h:mm:ss from an hour up. */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${String(m).padStart(2, "0")}:${ss}`;
}
