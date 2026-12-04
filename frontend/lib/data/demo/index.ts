import triviaJson from "@/demo/trivia.json";
import { readSession } from "@/lib/session";
import type { AdminQuestion, Profile, QuizSummary } from "@/lib/schemas";
import { ApiError } from "../http";
import type { DataSource, PlayableQuiz, PlayQuestion, PracticeQuiz, QuestionInput, Session } from "../types";
import { prepareForSave, review } from "./answerKey";
import { load, recordAttempt, seedHistory, update, type DemoQuiz, type DemoState, type DemoUser } from "./store";

/**
 * A complete backend that runs in the browser, for demos and static hosting
 * without the Spring services (NEXT_PUBLIC_DATA_SOURCE=demo, or "Try the demo"
 * when the gateway can't be reached). Any username and password sign in; every
 * demo account is an admin so the whole site can be shown. Data lives in
 * localStorage (see store.ts). Rules, limits and error codes follow the real
 * services, so the screens behave the same way.
 */

const MAX_PRACTICE = 50;
const KEEP_PRACTICE = 10;

/**
 * A little latency on reads, so loading states show as they would against the network.
 * Writes apply at once: a reload right after a click must not lose them.
 */
const tick = () => new Promise((r) => setTimeout(r, 60));

function b64url(obj: unknown) {
  return btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** An unsigned JWT-shaped token: the frontend only reads its claims (expiry, roles). */
function tokenFor(user: DemoUser) {
  const payload = {
    sub: user.username,
    userid: user.id,
    email: user.email,
    roles: ["ROLE_ADMIN", "ROLE_USER"],
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 30 * 86_400,
  };
  return `${b64url({ alg: "none", typ: "JWT" })}.${b64url(payload)}.demo`;
}

function findOrCreateUser(s: DemoState, username: string, email?: string): DemoUser {
  const existing = s.users.find((u) => u.username === username);
  if (existing) return existing;
  const user = { id: s.next.user++, username, email: email || `${username}@demo.local` };
  s.users.push(user);
  seedHistory(s, user);
  return user;
}

/** The signed-in demo user, from the session token's claims. */
function currentUser(s: DemoState): DemoUser {
  const session = readSession();
  let id: number | undefined;
  try {
    id = JSON.parse(atob(session!.token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).userid;
  } catch {}
  const user = s.users.find((u) => u.id === id);
  if (!user) throw new ApiError(401, "Your session has ended. Please sign in again.");
  return user;
}

function summary(q: DemoQuiz): QuizSummary {
  return {
    id: q.id,
    title: q.title,
    category: q.category,
    numberOfQuestions: q.questionIds.length,
    durationMinutes: q.durationMinutes,
    negativeMarking: q.negativeMarking,
  };
}

function toPlay(q: AdminQuestion): PlayQuestion {
  return {
    id: q.id,
    type: q.type,
    text: q.questionTitle,
    options: q.type === "NAT" ? [] : [q.option1, q.option2, q.option3, q.option4].map((o) => o ?? ""),
  };
}

function playable(s: DemoState, quiz: DemoQuiz): PlayableQuiz {
  const byId = new Map(s.questions.map((q) => [q.id, q]));
  return {
    id: quiz.id,
    title: quiz.title,
    durationMinutes: quiz.durationMinutes,
    negativeMarking: quiz.negativeMarking,
    // Questions deleted since are left out, as getQuestionFromId does
    questions: quiz.questionIds.flatMap((id) => (byId.has(id) ? [toPlay(byId.get(id)!)] : [])),
  };
}

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function emptyProfile(): Omit<Profile, "userId" | "username" | "email"> {
  return {
    fullName: null,
    college: null,
    branch: null,
    graduationYear: null,
    age: null,
    targetExam: null,
    targetYear: null,
    bio: null,
    theme: null,
    updatedAt: null,
  };
}

function profileOf(s: DemoState, user: DemoUser): Profile {
  return { userId: user.id, username: user.username, email: user.email, ...(s.profiles[user.id] ?? emptyProfile()) };
}

function checkRange(name: string, v: number | null, min: number, max: number) {
  if (v !== null && (v < min || v > max)) throw new ApiError(400, `${name} must be between ${min} and ${max}`);
}

export const demoDataSource: DataSource = {
  async signIn(username) {
    if (!username.trim()) throw new ApiError(401, "Invalid username or password");
    const user = update((s) => findOrCreateUser(s, username.trim()));
    return { token: tokenFor(user), username: user.username } satisfies Session;
  },

  async signUp(username, _password, email) {
    update((s) => {
      if (s.users.some((u) => u.username === username.trim())) throw new ApiError(409, "Username is already taken");
      findOrCreateUser(s, username.trim(), email);
    });
  },

  async oauthUrl(provider) {
    const user = update((s) => findOrCreateUser(s, `${provider}-demo`));
    // Straight to the callback page, as auth-service's redirect would after the provider
    return `/auth/callback/#token=${tokenFor(user)}&username=${encodeURIComponent(user.username)}`;
  },

  async listQuizzes() {
    await tick();
    return load()
      .quizzes.filter((q) => q.ownerId === null)
      .sort((a, b) => b.id - a.id)
      .map(summary);
  },

  async listCategories() {
    await tick();
    const counts = new Map<string, number>();
    for (const q of load().questions) if (q.category) counts.set(q.category, (counts.get(q.category) ?? 0) + 1);
    return [...counts].sort(([a], [b]) => a.localeCompare(b)).map(([category, count]) => ({ category, count }));
  },

  async getQuiz(id) {
    await tick();
    const s = load();
    const quiz = s.quizzes.find((q) => q.id === id);
    if (!quiz) throw new ApiError(404, "Quiz not found");
    return playable(s, quiz);
  },

  async randomQuiz() {
    await tick();
    const s = load();
    const catalogue = s.quizzes.filter((q) => q.ownerId === null && q.questionIds.length > 0);
    if (catalogue.length === 0) throw new ApiError(404, "No quizzes yet");
    return playable(s, catalogue[Math.floor(Math.random() * catalogue.length)]);
  },

  async quickTrivia() {
    await tick();
    const round = shuffle(triviaJson).slice(0, 10);
    const questions = round.map((q, i) => ({
      id: i + 1,
      type: "MCQ" as const,
      text: q.questionTitle,
      options: [q.option1, q.option2, q.option3, q.option4],
    }));
    const key = Object.fromEntries(round.map((q, i) => [i + 1, questions[i].options.indexOf(q.answer) + 1]));
    return { id: 0, title: null, durationMinutes: null, negativeMarking: false, questions, key } satisfies PracticeQuiz;
  },

  async createQuiz(input) {
    if (input.durationMinutes !== null && (input.durationMinutes < 1 || input.durationMinutes > 600))
      throw new ApiError(400, "The time limit must be 1 to 600 minutes");
    return update((s) => {
      const pool = s.questions.filter((q) => q.category === input.category).map((q) => q.id);
      if (pool.length === 0) throw new ApiError(422, "That category has no questions");
      const quiz: DemoQuiz = {
        id: s.next.quiz++,
        title: input.title,
        category: input.category,
        questionIds: shuffle(pool).slice(0, Math.max(1, input.numQ)),
        durationMinutes: input.durationMinutes,
        negativeMarking: input.negativeMarking,
        ownerId: null,
      };
      s.quizzes.push(quiz);
      return summary(quiz);
    });
  },

  async submit(quizId, answers) {
    return update((s) => {
      const user = currentUser(s);
      const quiz = s.quizzes.find((q) => q.id === quizId);
      if (!quiz) throw new ApiError(404, "Quiz not found");
      const { attempt, answered } = recordAttempt(s, quiz, user.id, answers, new Date());
      return {
        attemptId: attempt.id,
        score: attempt.score,
        total: attempt.total,
        correct: attempt.correct,
        wrong: attempt.wrong,
        negativeMarking: attempt.negativeMarking,
        results: answered.map(({ q, chosen }) => review(q, chosen)),
      };
    });
  },

  async listAttempts() {
    await tick();
    const s = load();
    const user = currentUser(s);
    return s.attempts
      .filter((a) => a.userId === user.id)
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
      .map((a) => ({
        id: a.id,
        quizId: a.quizId,
        quizTitle: a.quizTitle,
        category: a.category,
        score: a.score,
        correct: a.correct,
        wrong: a.wrong,
        negativeMarking: a.negativeMarking,
        total: a.total,
        submittedAt: a.submittedAt,
      }));
  },

  async getProfile() {
    await tick();
    const s = load();
    return profileOf(s, currentUser(s));
  },

  async updateProfile(input) {
    checkRange("age", input.age, 10, 100);
    checkRange("graduationYear", input.graduationYear, 1950, 2100);
    checkRange("targetYear", input.targetYear, 2000, 2100);
    return update((s) => {
      const user = currentUser(s);
      s.profiles[user.id] = {
        ...(s.profiles[user.id] ?? emptyProfile()),
        ...input,
        updatedAt: new Date().toISOString(),
      };
      return profileOf(s, user);
    });
  },

  async saveTheme(theme) {
    update((s) => {
      const user = currentUser(s);
      s.profiles[user.id] = { ...(s.profiles[user.id] ?? emptyProfile()), theme, updatedAt: new Date().toISOString() };
    });
  },

  // ---- Revision ----

  async listMistakes() {
    await tick();
    const s = load();
    const user = currentUser(s);
    const items = s.items
      .filter((i) => i.userId === user.id)
      .sort((a, b) => b.answeredAt.localeCompare(a.answeredAt) || b.attemptId - a.attemptId);
    const latest = new Map<number, (typeof items)[number]>();
    const wrong = new Map<number, number>();
    for (const i of items) {
      if (!latest.has(i.questionId)) latest.set(i.questionId, i);
      if (!i.correct) wrong.set(i.questionId, (wrong.get(i.questionId) ?? 0) + 1);
    }
    return [...latest.values()]
      .filter((i) => !i.correct)
      .slice(0, 50)
      .map((i) => ({ questionId: i.questionId, wrongCount: wrong.get(i.questionId)!, lastWrongAt: i.answeredAt }));
  },

  async listBookmarks() {
    await tick();
    const s = load();
    const user = currentUser(s);
    return s.bookmarks
      .filter((b) => b.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(({ questionId, createdAt }) => ({ questionId, createdAt }));
  },

  async addBookmark(questionId) {
    update((s) => {
      const user = currentUser(s);
      if (!s.bookmarks.some((b) => b.userId === user.id && b.questionId === questionId))
        s.bookmarks.push({ userId: user.id, questionId, createdAt: new Date().toISOString() });
    });
  },

  async removeBookmark(questionId) {
    update((s) => {
      const user = currentUser(s);
      s.bookmarks = s.bookmarks.filter((b) => !(b.userId === user.id && b.questionId === questionId));
    });
  },

  async getQuestions(ids) {
    await tick();
    const byId = new Map(load().questions.map((q) => [q.id, q]));
    return ids.flatMap((id) => (byId.has(id) ? [toPlay(byId.get(id)!)] : []));
  },

  async createPractice(questionIds, title) {
    const wanted = [...new Set(questionIds)];
    if (wanted.length === 0) throw new ApiError(400, "questionIds is required");
    if (wanted.length > MAX_PRACTICE) throw new ApiError(400, `at most ${MAX_PRACTICE} questions`);
    return update((s) => {
      const user = currentUser(s);
      const known = new Set(s.questions.map((q) => q.id));
      const ids = wanted.filter((id) => known.has(id));
      if (ids.length === 0) throw new ApiError(422, "none of these questions exist");
      const quiz: DemoQuiz = {
        id: s.next.quiz++,
        title: title.trim() || "Practice",
        category: "Revision",
        questionIds: ids,
        durationMinutes: null,
        negativeMarking: false,
        ownerId: user.id,
      };
      s.quizzes.push(quiz);
      const owned = s.quizzes.filter((q) => q.ownerId === user.id).sort((a, b) => b.id - a.id);
      const drop = new Set(owned.slice(KEEP_PRACTICE).map((q) => q.id));
      s.quizzes = s.quizzes.filter((q) => !drop.has(q.id));
      return summary(quiz);
    });
  },

  // ---- Admin: every demo account is an admin ----

  async listQuestions({ page, size = 20, category, text }) {
    await tick();
    const needle = text?.trim().toLowerCase() ?? "";
    const matches = load()
      .questions.filter((q) => (!category || q.category === category) && (!needle || q.questionTitle.toLowerCase().includes(needle)))
      .sort((a, b) => b.id - a.id);
    const p = Math.max(page, 0);
    const n = Math.min(Math.max(size, 1), 100);
    return { items: matches.slice(p * n, p * n + n), page: p, size: n, total: matches.length };
  },

  async createQuestion(input) {
    update((s) => {
      s.questions.push({ id: s.next.question++, ...saveChecked(input) });
    });
  },

  async updateQuestion(id, input) {
    return update((s) => {
      const i = s.questions.findIndex((q) => q.id === id);
      if (i < 0) throw new ApiError(404, `no question ${id}`);
      s.questions[i] = { id, ...saveChecked(input) };
      return s.questions[i];
    });
  },

  async deleteQuestion(id) {
    update((s) => {
      if (!s.questions.some((q) => q.id === id)) throw new ApiError(404, `no question ${id}`);
      s.questions = s.questions.filter((q) => q.id !== id);
    });
  },

  async importQuestions(questions, dryRun) {
    const errors: { index: number; message: string }[] = [];
    const prepared = questions.map((q, index) => {
      try {
        return prepareForSave(q ?? {});
      } catch (e) {
        errors.push({ index, message: (e as Error).message });
        return null;
      }
    });
    const total = questions.length;
    const valid = total - errors.length;
    if (total === 0) throw new ApiError(400, "nothing to import");
    if (errors.length > 0) {
      const message = `${errors.length} of ${total} questions have errors; nothing was imported`;
      if (!dryRun) throw new ApiError(400, message);
      return { dryRun, total, valid, created: 0, errors, message };
    }
    if (dryRun) return { dryRun, total, valid, created: 0, errors, message: `${total} questions are ready to import` };
    update((s) => {
      for (const q of prepared) s.questions.push({ id: s.next.question++, ...q! });
    });
    return { dryRun, total, valid, created: total, errors, message: `${total} questions imported` };
  },
};

/** prepareForSave, with its message as a 400 like question-service's. */
function saveChecked(input: QuestionInput) {
  try {
    return prepareForSave(input);
  } catch (e) {
    throw new ApiError(400, (e as Error).message);
  }
}
