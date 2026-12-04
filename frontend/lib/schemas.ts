import { z } from "zod";

// Wire shapes of the Spring gateway. Every response is parsed with these, so a
// backend change shows up as one clear error instead of undefined in the UI.

export const questionWrapperSchema = z.object({
  id: z.number(),
  questionTitle: z.string(),
  option1: z.string(),
  option2: z.string(),
  option3: z.string(),
  option4: z.string(),
});

/** Time limit in minutes (null = untimed) and whether a wrong answer costs 1/3 mark. */
const quizRules = {
  durationMinutes: z.number().int().positive().nullable(),
  negativeMarking: z.boolean(),
};

export const quizResponseSchema = z.object({
  id: z.number(),
  title: z.string().nullable(),
  ...quizRules,
  questions: z.array(questionWrapperSchema).nullable().transform((q) => q ?? []),
});

export const quizSummarySchema = z.object({
  id: z.number(),
  title: z.string(),
  category: z.string().nullable(),
  numberOfQuestions: z.number(),
  ...quizRules,
});

export const categoryCountSchema = z.object({
  category: z.string(),
  count: z.number(),
});

export const reviewItemSchema = z.object({
  id: z.number(),
  chosen: z.string().nullable(),
  answer: z.string(),
  correct: z.boolean(),
  hint: z.string().nullable(),
});

export const submitResultSchema = z.object({
  attemptId: z.number().nullable(),
  /** Marks, 2 decimals: correct answers, minus 1/3 per wrong one under negative marking. Can be < 0. */
  score: z.number(),
  total: z.number(),
  correct: z.number(),
  /** Wrong answers; skipped questions count in neither correct nor wrong. */
  wrong: z.number(),
  negativeMarking: z.boolean(),
  results: z.array(reviewItemSchema),
});

export const attemptSchema = z.object({
  id: z.number(),
  quizId: z.number(),
  quizTitle: z.string().nullable(),
  category: z.string().nullable(),
  /** Marks, as in the submit result. */
  score: z.number(),
  correct: z.number(),
  wrong: z.number(),
  negativeMarking: z.boolean(),
  total: z.number(),
  submittedAt: z.string(),
});

/** GET /trivia/get: Open Trivia DB questions, answers included (no ids). */
export const triviaQuestionSchema = z.object({
  category: z.string().nullable(),
  difficulty: z.string().nullable(),
  questionTitle: z.string(),
  option1: z.string(),
  option2: z.string(),
  option3: z.string(),
  option4: z.string(),
  answer: z.string(),
});

export const loginSchema = z.object({
  token: z.string(),
  username: z.string(),
});

export const authUrlSchema = z.object({ authUrl: z.string().url() });

export const profileSchema = z.object({
  userId: z.number(),
  username: z.string().nullable(),
  email: z.string().nullable(),
  fullName: z.string().nullable(),
  college: z.string().nullable(),
  branch: z.string().nullable(),
  graduationYear: z.number().nullable(),
  age: z.number().nullable(),
  targetExam: z.string().nullable(),
  targetYear: z.number().nullable(),
  bio: z.string().nullable(),
  /** Theme id saved from the theme menu; null = follow the system. */
  theme: z.string().nullable(),
  updatedAt: z.string().nullable(),
});

export type Profile = z.infer<typeof profileSchema>;
/** Editable part of the profile (PUT /user/profile). */
export type ProfileInput = Pick<
  Profile,
  "fullName" | "college" | "branch" | "graduationYear" | "age" | "targetExam" | "targetYear" | "bio"
>;

export type QuizSummary = z.infer<typeof quizSummarySchema>;
export type CategoryCount = z.infer<typeof categoryCountSchema>;
export type ReviewItem = z.infer<typeof reviewItemSchema>;
export type SubmitResult = z.infer<typeof submitResultSchema>;
export type Attempt = z.infer<typeof attemptSchema>;
