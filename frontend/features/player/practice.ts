import type { Answers, PracticeQuiz } from "@/lib/data";
import type { SubmitResult } from "@/lib/schemas";

/** Scores a practice round (all MCQ) in the browser, in the same shape the backend returns. */
export function scorePractice(quiz: PracticeQuiz, answers: Answers): SubmitResult {
  const results = quiz.questions.map((q) => {
    const chosen = answers[q.id] ?? null;
    const right = quiz.key[q.id];
    return {
      id: q.id,
      type: "MCQ" as const,
      chosen,
      correctOptions: right > 0 ? [right] : [],
      answerMin: null,
      answerMax: null,
      answer: q.options[right - 1] ?? "",
      correct: right > 0 && chosen === String(right),
      hint: null,
      explanation: null,
    };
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
