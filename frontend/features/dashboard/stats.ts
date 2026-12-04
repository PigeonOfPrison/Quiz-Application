import type { Attempt } from "@/lib/schemas";

// Everything here is derived in the browser from the attempts list, so the
// dashboard, profile and catalogue share one request and one set of rules.

export function dayKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function summarize(attempts: Attempt[]) {
  const answered = attempts.reduce((s, a) => s + a.total, 0);
  // Accuracy counts correct answers, not marks, so negative marking doesn't skew it
  const correct = attempts.reduce((s, a) => s + a.correct, 0);
  const days = new Set(attempts.map((a) => dayKey(new Date(a.submittedAt))));

  // Streak: consecutive days with an attempt, ending today (or yesterday, so it
  // doesn't read 0 before today's practice).
  let streak = 0;
  const d = new Date();
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  while (days.has(dayKey(d))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }

  return {
    quizzes: attempts.length,
    answered,
    correct,
    accuracy: answered ? Math.round((correct / answered) * 100) : null,
    activeDays: days.size,
    streak,
  };
}

export function byCategory(attempts: Attempt[]) {
  const acc = new Map<string, { correct: number; total: number }>();
  for (const a of attempts) {
    const k = a.category ?? "Uncategorised";
    const v = acc.get(k) ?? { correct: 0, total: 0 };
    acc.set(k, { correct: v.correct + a.correct, total: v.total + a.total });
  }
  return [...acc.entries()]
    .map(([category, v]) => ({ category, pct: v.total ? Math.round((v.correct / v.total) * 100) : 0, total: v.total }))
    .sort((a, b) => a.pct - b.pct); // weakest first
}

/** Best score (in marks) per quiz id, for the catalogue. */
export function bestByQuiz(attempts: Attempt[]) {
  const best = new Map<number, { score: number; total: number }>();
  for (const a of attempts) {
    const b = best.get(a.quizId);
    if (!b || a.score / (a.total || 1) > b.score / (b.total || 1)) best.set(a.quizId, { score: a.score, total: a.total });
  }
  return best;
}
