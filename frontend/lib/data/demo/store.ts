import questionsJson from "@/demo/questions.json";
import quizzesJson from "@/demo/quizzes.json";
import type { QuestionInput } from "../types";
import type { AdminQuestion, Attempt, Profile } from "@/lib/schemas";
import { isCorrect, marks, prepareForSave } from "./answerKey";

/**
 * The demo backend's database: one JSON document in localStorage, seeded from
 * frontend/demo/ (the same files scripts/load-demo.ps1 loads into the real backend).
 * Everything stays in this browser; "Reset demo data" starts it again.
 */

export type DemoQuiz = {
  id: number;
  title: string;
  category: string | null;
  questionIds: number[];
  durationMinutes: number | null;
  negativeMarking: boolean;
  /** Set for a personal practice quiz, which the catalogue leaves out. */
  ownerId: number | null;
};

export type DemoAttempt = Attempt & { userId: number };
export type DemoItem = { userId: number; attemptId: number; questionId: number; correct: boolean; answeredAt: string };
export type DemoUser = { id: number; username: string; email: string };

export type DemoState = {
  version: 1;
  next: { question: number; quiz: number; attempt: number; user: number };
  questions: AdminQuestion[];
  quizzes: DemoQuiz[];
  users: DemoUser[];
  attempts: DemoAttempt[];
  items: DemoItem[];
  bookmarks: { userId: number; questionId: number; createdAt: string }[];
  profiles: Record<number, Omit<Profile, "userId" | "username" | "email">>;
};

const KEY = "qp.demo.v1";
let memory: DemoState | null = null; // used when storage is unavailable

function seed(): DemoState {
  const questions = (questionsJson as Partial<QuestionInput>[]).map((q, i) => ({ id: i + 1, ...prepareForSave(q) }));
  const quizzes: DemoQuiz[] = (
    quizzesJson as { title: string; category: string; numQ: number; durationMinutes: number | null; negativeMarking: boolean }[]
  ).map((z, i) => ({
    id: i + 1,
    title: z.title,
    category: z.category,
    questionIds: questions.filter((q) => q.category === z.category).slice(0, z.numQ).map((q) => q.id),
    durationMinutes: z.durationMinutes,
    negativeMarking: z.negativeMarking,
    ownerId: null,
  }));
  return {
    version: 1,
    next: { question: questions.length + 1, quiz: quizzes.length + 1, attempt: 1, user: 1 },
    questions,
    quizzes,
    users: [],
    attempts: [],
    items: [],
    bookmarks: [],
    profiles: {},
  };
}

export function load(): DemoState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as DemoState;
  } catch {
    if (memory) return memory;
  }
  const fresh = seed();
  save(fresh);
  return fresh;
}

export function save(state: DemoState) {
  memory = state;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked: keep it in memory for this page */
  }
}

/** Applies a change to the stored state and returns the callback's result. */
export function update<T>(fn: (s: DemoState) => T): T {
  const s = load();
  const out = fn(s);
  save(s);
  return out;
}

export function resetDemoData() {
  memory = null;
  try {
    localStorage.removeItem(KEY);
  } catch {}
}

// ---- Scoring an attempt, shared by submit and the seeded history ----

export function recordAttempt(s: DemoState, quiz: DemoQuiz, userId: number, answers: Record<number, string>, at: Date) {
  const byId = new Map(s.questions.map((q) => [q.id, q]));
  const answered = Object.entries(answers)
    .map(([id, chosen]) => ({ q: byId.get(Number(id)), chosen }))
    .filter((a): a is { q: AdminQuestion; chosen: string } => !!a.q && !!a.chosen.trim());
  const results = answered.map(({ q, chosen }) => ({ q, chosen, correct: isCorrect(q, chosen) }));
  const correct = results.filter((r) => r.correct).length;
  const wrong = results.length - correct;
  // GATE rules: only a wrong MCQ answer costs marks
  const penalised = results.filter((r) => !r.correct && r.q.type === "MCQ").length;

  const attempt: DemoAttempt = {
    id: s.next.attempt++,
    quizId: quiz.id,
    quizTitle: quiz.title,
    category: quiz.category,
    score: marks(correct, penalised, quiz.negativeMarking),
    correct,
    wrong,
    negativeMarking: quiz.negativeMarking,
    total: quiz.questionIds.length,
    submittedAt: at.toISOString(),
    userId,
  };
  s.attempts.push(attempt);
  for (const r of results)
    s.items.push({ userId, attemptId: attempt.id, questionId: r.q.id, correct: r.correct, answeredAt: attempt.submittedAt });
  return { attempt, answered };
}

/**
 * A few weeks of made-up history for a new demo user, so the dashboard, its
 * activity grid and the mistakes list have something to show straight away.
 * Deterministic per username.
 */
export function seedHistory(s: DemoState, user: DemoUser) {
  let x = [...user.username].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) || 1;
  const rand = () => ((x = (x * 1103515245 + 12345) >>> 0) % 10000) / 10000;
  const catalogue = s.quizzes.filter((q) => q.ownerId === null);
  const byId = new Map(s.questions.map((q) => [q.id, q]));
  const days = [26, 22, 19, 15, 12, 9, 6, 4, 2];

  for (const daysAgo of days) {
    const quiz = catalogue[Math.floor(rand() * catalogue.length)];
    const answers: Record<number, string> = {};
    for (const id of quiz.questionIds) {
      const q = byId.get(id)!;
      const roll = rand();
      if (roll < 0.1) continue; // skipped
      const right = q.type === "NAT" ? String(q.answerMin) : q.answerOptions!;
      if (roll < 0.72) answers[id] = right;
      else if (q.type === "NAT") answers[id] = String((q.answerMax ?? 0) + 1 + Math.floor(rand() * 5));
      else answers[id] = String(([1, 2, 3, 4].find((n) => !right.split(",").includes(String(n))) ?? 1));
    }
    const at = new Date(Date.now() - daysAgo * 86_400_000 - Math.floor(rand() * 8) * 3_600_000);
    recordAttempt(s, quiz, user.id, answers, at);
  }
}
