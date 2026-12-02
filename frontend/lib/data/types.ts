import type { Attempt, CategoryCount, Profile, ProfileInput, QuizSummary, SubmitResult } from "@/lib/schemas";

/** A question as the player sees it, whatever backend it came from. */
export type PlayQuestion = {
  id: number;
  text: string;
  options: string[];
};

export type PlayableQuiz = {
  id: number;
  questions: PlayQuestion[];
};

export type Session = { token: string; username: string };

export type OAuthProvider = "google" | "github";

/** questionId -> chosen option text */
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
  createQuiz(input: { title: string; category: string; numQ: number }): Promise<QuizSummary>;

  submit(quizId: number, answers: Answers): Promise<SubmitResult>;
  listAttempts(): Promise<Attempt[]>;

  getProfile(): Promise<Profile>;
  updateProfile(input: ProfileInput): Promise<Profile>;
}
