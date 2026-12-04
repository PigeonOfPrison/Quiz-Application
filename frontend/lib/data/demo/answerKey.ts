import type { QuestionInput } from "../types";
import type { AdminQuestion, ReviewItem } from "@/lib/schemas";

/**
 * The backend's answer rules, for the in-browser demo backend. Mirrors
 * question-service's AnswerKey / QuestionService.prepareForSave and quiz-service's
 * marks(), so a demo result is the result the real backend would give.
 */

/** "1,3" -> [1, 3]; null when anything isn't an option number 1-4. */
function parseOptions(s: string | null | undefined): number[] | null {
  if (!s || !s.trim()) return null;
  const out = new Set<number>();
  for (const part of s.split(",")) {
    const n = Number(part.trim());
    if (!Number.isInteger(n) || n < 1 || n > 4) return null;
    out.add(n);
  }
  return [...out].sort((a, b) => a - b);
}

function parseNumber(s: string): number | null {
  if (!/^\s*-?(\d+\.?\d*|\.\d+)\s*$/.test(s)) return null;
  return Number(s);
}

export function correctOptions(q: AdminQuestion): number[] {
  if (q.type === "NAT") return [];
  return parseOptions(q.answerOptions) ?? [];
}

/** Exactly right? MSQ is all-or-nothing; a blank response is never right. */
export function isCorrect(q: AdminQuestion, response: string | null | undefined): boolean {
  if (!response || !response.trim()) return false;
  if (q.type === "NAT") {
    const v = parseNumber(response);
    const max = q.answerMax ?? q.answerMin;
    return v !== null && q.answerMin !== null && max !== null && v >= q.answerMin && v <= max;
  }
  const chosen = parseOptions(response);
  const right = correctOptions(q);
  return !!chosen && chosen.length > 0 && chosen.join(",") === right.join(",");
}

export function review(q: AdminQuestion, chosen: string): ReviewItem {
  return {
    id: q.id,
    type: q.type,
    chosen,
    correctOptions: correctOptions(q),
    answerMin: q.answerMin,
    answerMax: q.answerMax,
    answer: q.answer,
    correct: isCorrect(q, chosen),
    hint: q.hint,
    explanation: q.explanation,
  };
}

/** Marks to 2 decimals: +1 per correct answer, -1/3 per wrong MCQ answer under negative marking. */
export function marks(correct: number, penalised: number, negativeMarking: boolean): number {
  if (!negativeMarking) return correct;
  return Math.round(((3 * correct - penalised) / 3) * 100) / 100;
}

const plain = (n: number) => String(Number(n.toFixed(4)));

/**
 * Validates and fills in a question before a save, as the backend does: type
 * defaults to MCQ, an MCQ may give its answer as text, NAT clears the options,
 * and the display answer is rebuilt. Throws an Error with the backend's message.
 */
export function prepareForSave(input: Partial<QuestionInput> & { answer?: string | null }): Omit<AdminQuestion, "id"> {
  const type = input.type ?? "MCQ";
  if (!input.questionTitle || !input.questionTitle.trim()) throw new Error("questionTitle is required");
  const base = {
    type,
    questionTitle: input.questionTitle,
    category: input.category?.trim() || null,
    difficulty: input.difficulty as AdminQuestion["difficulty"],
    hint: input.hint?.trim() ? input.hint : null,
    explanation: input.explanation?.trim() ? input.explanation : null,
  };

  let q: Omit<AdminQuestion, "id">;
  if (type === "NAT") {
    const min = input.answerMin;
    if (min === null || min === undefined || Number.isNaN(min)) throw new Error("NAT needs answerMin");
    const max = input.answerMax === null || input.answerMax === undefined ? min : input.answerMax;
    if (min > max) throw new Error("answerMin is above answerMax");
    q = {
      ...base,
      option1: null,
      option2: null,
      option3: null,
      option4: null,
      answerOptions: null,
      answerMin: min,
      answerMax: max,
      answer: min === max ? plain(min) : `${plain(min)} to ${plain(max)}`,
    };
  } else {
    const options = [input.option1, input.option2, input.option3, input.option4];
    if (options.some((o) => !o || !o.trim())) throw new Error(`${type} needs four non-empty options`);
    let right = parseOptions(input.answerOptions);
    if ((!right || right.length === 0) && type === "MCQ" && input.answer) {
      const i = options.map((o) => o!.trim()).indexOf(input.answer.trim());
      if (i >= 0) right = [i + 1];
    }
    if (!right || right.length === 0) throw new Error(`${type} needs answerOptions (option numbers 1-4)`);
    if (type === "MCQ" && right.length !== 1) throw new Error("MCQ has exactly one right option");
    q = {
      ...base,
      option1: options[0]!,
      option2: options[1]!,
      option3: options[2]!,
      option4: options[3]!,
      answerOptions: right.join(","),
      answerMin: null,
      answerMax: null,
      answer: right.map((i) => options[i - 1]).join("; "),
    };
  }

  if (!q.difficulty || !["easy", "medium", "hard", "insane"].includes(q.difficulty))
    throw new Error("difficulty is required (easy, medium, hard or insane)");
  if (q.category && q.category.length > 45) throw new Error("category is longer than 45 characters");
  [q.option1, q.option2, q.option3, q.option4].forEach((o, i) => {
    if (o && o.length > 255) throw new Error(`option${i + 1} is longer than 255 characters`);
  });
  if (q.answer.length > 255) q.answer = q.answer.slice(0, 254) + "…";
  return q;
}
