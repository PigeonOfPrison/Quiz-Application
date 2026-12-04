import type {
  AdminQuestion,
  Attempt,
  Bookmark,
  CategoryCount,
  ImportResult,
  Mistake,
  Profile,
  ProfileInput,
  QuestionPage,
  QuestionType,
  QuizSummary,
  SubmitResult,
} from "@/lib/schemas";

export type { QuestionType };

/** A question as the player sees it, whatever backend it came from. */
export type PlayQuestion = {
  id: number;
  type: QuestionType;
  /** Markdown with $maths$ and fenced code (plain text in practice rounds). */
  text: string;
  /** Four options for MCQ/MSQ, none for NAT. */
  options: string[];
};

export type PlayableQuiz = {
  id: number;
  title: string | null;
  /** Time limit in minutes; null = untimed (the player counts up instead). */
  durationMinutes: number | null;
  /** A wrong MCQ answer costs 1/3 of a mark; MSQ, NAT and skipped ones cost nothing. */
  negativeMarking: boolean;
  questions: PlayQuestion[];
};

export type CreateQuizInput = {
  title: string;
  category: string;
  numQ: number;
  durationMinutes: number | null;
  negativeMarking: boolean;
};

/** A practice round scored in the browser: nothing is saved as an attempt. All MCQ. */
export type PracticeQuiz = PlayableQuiz & {
  /** questionId -> right option number (1-4) */
  key: Record<number, number>;
};

/** A question to create, update or import: AdminQuestion without the server-made id and answer text. */
export type QuestionInput = Omit<AdminQuestion, "id" | "answer">;

export type QuestionQuery = { page: number; size?: number; category?: string; text?: string };

export type Session = { token: string; username: string };

export type OAuthProvider = "google" | "github";

/**
 * questionId -> response: the option number ("2") for MCQ, sorted option numbers
 * ("1,3") for MSQ, the number typed for NAT. Unanswered questions have no entry.
 */
export type Answers = Record<number, string>;

/**
 * Everything the screens need from a backend. Screens import `data` from
 * "@/lib/data" and never call fetch themselves, so swapping the Spring
 * gateway for the static + Supabase product backend is one new adapter.
 */
export interface DataSource {
  signIn(username: string, password: string): Promise<Session>;
  signUp(username: string, password: string, email: string): Promise<void>;
  oauthUrl(provider: OAuthProvider): Promise<string>;

  listQuizzes(): Promise<QuizSummary[]>;
  listCategories(): Promise<CategoryCount[]>;
  getQuiz(id: number): Promise<PlayableQuiz>;
  randomQuiz(): Promise<PlayableQuiz>;
  /** 10 Open Trivia DB questions for a quick, unsaved round. */
  quickTrivia(): Promise<PracticeQuiz>;
  createQuiz(input: CreateQuizInput): Promise<QuizSummary>;

  submit(quizId: number, answers: Answers): Promise<SubmitResult>;
  listAttempts(): Promise<Attempt[]>;

  getProfile(): Promise<Profile>;
  updateProfile(input: ProfileInput): Promise<Profile>;
  /** Saves only the theme (null = follow the system). */
  saveTheme(theme: string | null): Promise<void>;

  // Revision
  /** Questions whose latest answer was wrong (the mistakes queue), most recent first. */
  listMistakes(): Promise<Mistake[]>;
  listBookmarks(): Promise<Bookmark[]>;
  addBookmark(questionId: number): Promise<void>;
  removeBookmark(questionId: number): Promise<void>;
  /** Questions by id, as the player shows them (no answers); unknown ids are left out. */
  getQuestions(ids: number[]): Promise<PlayQuestion[]>;
  /** A personal, untimed practice quiz from up to 50 question ids; kept out of the catalogue. */
  createPractice(questionIds: number[], title: string): Promise<QuizSummary>;

  // Admin (ROLE_ADMIN; others get 403)
  listQuestions(query: QuestionQuery): Promise<QuestionPage>;
  createQuestion(input: QuestionInput): Promise<void>;
  updateQuestion(id: number, input: QuestionInput): Promise<AdminQuestion>;
  deleteQuestion(id: number): Promise<void>;
  /** All-or-nothing. A dry run validates only; a real import with errors throws. */
  importQuestions(questions: QuestionInput[], dryRun: boolean): Promise<ImportResult>;
}
