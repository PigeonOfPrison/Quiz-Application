import { z } from "zod";

// Wire shapes of the Spring gateway. Every response is parsed with these, so a
// backend change shows up as one clear error instead of undefined in the UI.

/**
 * MCQ: one right option. MSQ: one or more, all-or-nothing. NAT: a typed number.
 * Older payloads have no type; they are MCQ.
 */
export const questionTypeSchema = z
  .enum(["MCQ", "MSQ", "NAT"])
  .nullish()
  .transform((t) => t ?? "MCQ");
export type QuestionType = z.output<typeof questionTypeSchema>;

/** Question text and options are Markdown with $maths$ and fenced code. Options are null for NAT. */
export const questionWrapperSchema = z.object({
  id: z.number(),
  questionTitle: z.string(),
  type: questionTypeSchema,
  option1: z.string().nullable(),
  option2: z.string().nullable(),
  option3: z.string().nullable(),
  option4: z.string().nullable(),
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
  type: questionTypeSchema,
  /** The response as sent: option numbers ("2", "1,3") or, for NAT, the number typed. */
  chosen: z.string().nullable(),
  /** Right option numbers (1-4) for MCQ/MSQ; empty for NAT. */
  correctOptions: z.array(z.number()).nullish().transform((o) => o ?? []),
  /** NAT: the accepted range, inclusive. */
  answerMin: z.number().nullish().transform((n) => n ?? null),
  answerMax: z.number().nullish().transform((n) => n ?? null),
  /** The right answer as display text. */
  answer: z.string(),
  correct: z.boolean(),
  hint: z.string().nullable(),
  /** Markdown, shown on the result page. */
  explanation: z.string().nullish().transform((e) => e ?? null),
});

export const submitResultSchema = z.object({
  attemptId: z.number().nullable(),
  /**
   * Marks, 2 decimals: correct answers, minus 1/3 per wrong MCQ answer under negative
   * marking (MSQ and NAT are never negatively marked). Can be < 0.
   */
  score: z.number(),
  total: z.number(),
  correct: z.number(),
  /** Wrong answers of any type; skipped questions count in neither correct nor wrong. */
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

// ---- Admin (B4): the full question bank, answers included ----

export const difficultySchema = z.enum(["easy", "medium", "hard", "insane"]);
export type Difficulty = z.infer<typeof difficultySchema>;

/** A question as stored. answerOptions: "2" or "1,3" (MCQ/MSQ); answerMin/answerMax: NAT range, inclusive. */
export const adminQuestionSchema = z.object({
  id: z.number(),
  category: z.string().nullable(),
  difficulty: difficultySchema,
  type: questionTypeSchema,
  questionTitle: z.string(),
  option1: z.string().nullable(),
  option2: z.string().nullable(),
  option3: z.string().nullable(),
  option4: z.string().nullable(),
  /** Display text of the right answer, rebuilt by the server on save. */
  answer: z.string(),
  answerOptions: z.string().nullable(),
  answerMin: z.number().nullable(),
  answerMax: z.number().nullable(),
  hint: z.string().nullable(),
  explanation: z.string().nullable(),
});

/** GET /question/all: newest first, page counts from 0. */
export const questionPageSchema = z.object({
  items: z.array(adminQuestionSchema),
  page: z.number(),
  size: z.number(),
  total: z.number(),
});

/** POST /question/import: all-or-nothing; errors name the 0-based index in the posted array. */
export const importResultSchema = z.object({
  dryRun: z.boolean(),
  total: z.number(),
  valid: z.number(),
  created: z.number(),
  errors: z.array(z.object({ index: z.number(), message: z.string() })),
  message: z.string(),
});

// ---- Revision ----

/** GET /quiz/mistakes: questions whose latest answer was wrong, most recent first. */
export const mistakeSchema = z.object({
  questionId: z.number(),
  /** Every wrong answer to it so far. */
  wrongCount: z.number(),
  lastWrongAt: z.string(),
});

/** GET /user/bookmarks, newest first. */
export const bookmarkSchema = z.object({
  questionId: z.number(),
  createdAt: z.string(),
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
export type Mistake = z.infer<typeof mistakeSchema>;
export type Bookmark = z.infer<typeof bookmarkSchema>;
export type AdminQuestion = z.infer<typeof adminQuestionSchema>;
export type QuestionPage = z.infer<typeof questionPageSchema>;
export type ImportResult = z.infer<typeof importResultSchema>;
