import type { Answers, PracticeQuiz } from "@/lib/data";
import type { SubmitResult } from "@/lib/schemas";

/** Scores a practice round in the browser, in the same shape the backend returns. */
export function scorePractice(quiz: PracticeQuiz, answers: Answers): SubmitResult {
  const results = quiz.questions.map((q) => {
    const chosen = answers[q.id] ?? null;
    const answer = quiz.key[q.id];
    return { id: q.id, chosen, answer, correct: chosen === answer, hint: null };
  });
  const correct = results.filter((r) => r.correct).length;
  return {
    attemptId: null,
    score: correct,
    total: results.length,
    correct,
    wrong: results.filter((r) => r.chosen !== null && !r.correct).length,
    negativeMarking: false,
    results,
  };
}
