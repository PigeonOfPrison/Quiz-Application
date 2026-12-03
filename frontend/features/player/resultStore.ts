import type { PlayQuestion } from "@/lib/data";
import type { SubmitResult } from "@/lib/schemas";

// The submit response carries the review, but the result page also needs the
// question text and options. They're handed over through sessionStorage so the
// result page stays a static route (/result/?attempt=…).

export type StoredResult = {
  quizId: number;
  seconds: number;
  questions: PlayQuestion[];
  result: SubmitResult;
  /** A quick-trivia round: scored in the browser, not saved. */
  practice?: boolean;
};

const prefix = "qp.result.";

export function saveResult(r: StoredResult): string {
  const key = String(r.result.attemptId ?? Date.now());
  try {
    sessionStorage.setItem(prefix + key, JSON.stringify(r));
  } catch {
    /* ignore: the result page will say the review is unavailable */
  }
  return key;
}

export function loadResult(key: string): StoredResult | null {
  try {
    const raw = sessionStorage.getItem(prefix + key);
    return raw ? (JSON.parse(raw) as StoredResult) : null;
  } catch {
    return null;
  }
}
