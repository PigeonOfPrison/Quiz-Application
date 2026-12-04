import { z } from "zod";
import {
  adminQuestionSchema,
  attemptSchema,
  authUrlSchema,
  bookmarkSchema,
  categoryCountSchema,
  importResultSchema,
  loginSchema,
  mistakeSchema,
  profileSchema,
  questionWrapperSchema,
  questionPageSchema,
  quizResponseSchema,
  quizSummarySchema,
  submitResultSchema,
  triviaQuestionSchema,
} from "@/lib/schemas";
import { request } from "./http";
import type { DataSource, PlayableQuiz, PlayQuestion, PracticeQuiz } from "./types";

/** Adapter for the Spring Boot microservices behind the API gateway. */

function toPlayQuestion(q: z.infer<typeof questionWrapperSchema>): PlayQuestion {
  return {
    id: q.id,
    type: q.type,
    text: q.questionTitle,
    options: q.type === "NAT" ? [] : [q.option1, q.option2, q.option3, q.option4].map((o) => o ?? ""),
  };
}

function toPlayable(raw: z.infer<typeof quizResponseSchema>): PlayableQuiz {
  return {
    id: raw.id,
    title: raw.title,
    durationMinutes: raw.durationMinutes,
    negativeMarking: raw.negativeMarking,
    questions: raw.questions.map(toPlayQuestion),
  };
}

function toPractice(raw: z.infer<typeof triviaQuestionSchema>[]): PracticeQuiz {
  // Trivia questions have no ids; number them for this round only.
  const questions = raw.map((q, i) => ({
    id: i + 1,
    type: "MCQ" as const,
    text: q.questionTitle,
    options: [q.option1, q.option2, q.option3, q.option4],
  }));
  // The answer comes as text; the player works in option numbers
  const key = Object.fromEntries(
    raw.map((q, i) => [i + 1, questions[i].options.findIndex((o) => o.trim() === q.answer.trim()) + 1]),
  );
  // Practice rounds are untimed and never negatively marked
  return { id: 0, title: null, durationMinutes: null, negativeMarking: false, questions, key };
}

const json = (body: unknown) => JSON.stringify(body);

export const springDataSource: DataSource = {
  signIn: (username, password) =>
    request("/auth/login", loginSchema, { method: "POST", body: json({ username, password }), auth: false }),

  async signUp(username, password, email) {
    await request("/auth/register", z.unknown(), {
      method: "POST",
      body: json({ username, password, email }),
      auth: false,
    });
  },

  async oauthUrl(provider) {
    const { authUrl } = await request(`/auth/oauth2/${provider}/auth-url`, authUrlSchema, { auth: false });
    return authUrl;
  },

  listQuizzes: () => request("/quiz/all", z.array(quizSummarySchema)),

  listCategories: () => request("/question/categories", z.array(categoryCountSchema)),

  getQuiz: async (id) => toPlayable(await request(`/quiz/get/${id}`, quizResponseSchema)),

  randomQuiz: async () => toPlayable(await request("/quiz/get/random", quizResponseSchema)),

  quickTrivia: async () =>
    toPractice(await request("/trivia/get?amount=10", z.array(triviaQuestionSchema))),

  createQuiz: (input) =>
    request("/quiz/create", quizSummarySchema, { method: "POST", body: json(input) }),

  submit: (quizId, answers) =>
    request(`/quiz/submit/${quizId}`, submitResultSchema, {
      method: "POST",
      body: json(Object.entries(answers).map(([id, response]) => ({ id: Number(id), response }))),
    }),

  listAttempts: () => request("/quiz/attempts", z.array(attemptSchema)),

  getProfile: () => request("/user/profile", profileSchema),

  updateProfile: (input) => request("/user/profile", profileSchema, { method: "PUT", body: json(input) }),

  async saveTheme(theme) {
    // keepalive: the save must survive a reload or navigation right after the click
    await request("/user/profile/theme", profileSchema, { method: "PUT", body: json({ theme }), keepalive: true });
  },

  listMistakes: () => request("/quiz/mistakes", z.array(mistakeSchema)),

  listBookmarks: () => request("/user/bookmarks", z.array(bookmarkSchema)),

  async addBookmark(questionId) {
    await request("/user/bookmarks", z.unknown(), { method: "POST", body: json({ questionId }) });
  },

  async removeBookmark(questionId) {
    await request(`/user/bookmarks/${questionId}`, z.unknown(), { method: "DELETE" });
  },

  async getQuestions(ids) {
    if (ids.length === 0) return [];
    const raw = await request("/question/getQuestions", z.array(questionWrapperSchema), {
      method: "POST",
      body: json(ids),
    });
    return raw.map(toPlayQuestion);
  },

  createPractice: (questionIds, title) =>
    request("/quiz/practice", quizSummarySchema, { method: "POST", body: json({ questionIds, title }) }),

  listQuestions({ page, size = 20, category, text }) {
    const params = new URLSearchParams({ page: String(page), size: String(size) });
    if (category) params.set("category", category);
    if (text) params.set("q", text);
    return request(`/question/all?${params}`, questionPageSchema);
  },

  async createQuestion(input) {
    await request("/question/create", z.unknown(), { method: "POST", body: json(input) });
  },

  updateQuestion: (id, input) =>
    request(`/question/${id}`, adminQuestionSchema, { method: "PUT", body: json(input) }),

  async deleteQuestion(id) {
    await request(`/question/${id}`, z.unknown(), { method: "DELETE" });
  },

  importQuestions: (questions, dryRun) =>
    request(`/question/import?dryRun=${dryRun}`, importResultSchema, { method: "POST", body: json(questions) }),
};
