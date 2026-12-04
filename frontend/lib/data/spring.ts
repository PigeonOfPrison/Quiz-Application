import { z } from "zod";
import {
  attemptSchema,
  authUrlSchema,
  categoryCountSchema,
  loginSchema,
  profileSchema,
  quizResponseSchema,
  quizSummarySchema,
  submitResultSchema,
  triviaQuestionSchema,
} from "@/lib/schemas";
import { request } from "./http";
import type { DataSource, PlayableQuiz, PracticeQuiz } from "./types";

/** Adapter for the Spring Boot microservices behind the API gateway. */

function toPlayable(raw: z.infer<typeof quizResponseSchema>): PlayableQuiz {
  return {
    id: raw.id,
    title: raw.title,
    durationMinutes: raw.durationMinutes,
    negativeMarking: raw.negativeMarking,
    questions: raw.questions.map((q) => ({
      id: q.id,
      text: q.questionTitle,
      options: [q.option1, q.option2, q.option3, q.option4],
    })),
  };
}

function toPractice(raw: z.infer<typeof triviaQuestionSchema>[]): PracticeQuiz {
  // Trivia questions have no ids; number them for this round only.
  const questions = raw.map((q, i) => ({
    id: i + 1,
    text: q.questionTitle,
    options: [q.option1, q.option2, q.option3, q.option4],
  }));
  // Practice rounds are untimed and never negatively marked
  return { id: 0, title: null, durationMinutes: null, negativeMarking: false, questions, key: Object.fromEntries(raw.map((q, i) => [i + 1, q.answer])) };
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
};
