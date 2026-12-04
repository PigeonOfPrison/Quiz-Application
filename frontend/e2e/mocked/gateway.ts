import type { Page, Route } from "@playwright/test";

// An in-memory stand-in for the API gateway, wired in with page.route.

const API = "http://localhost:8765";

/** Unsigned JWT with a far-future exp: the frontend only reads exp; the real gateway verifies. */
function fakeJwt(username: string) {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b64({ alg: "none" })}.${b64({ sub: username, exp: 4102444800 })}.sig`;
}

export const QUIZ = { id: 7, title: "Java warm-up", category: "java", durationMinutes: null, negativeMarking: false };
/** Same questions, as a 1-minute exam with negative marking. Listed second, so "first quiz" flows stay untimed. */
export const TIMED_QUIZ = { id: 8, title: "Java sprint", category: "java", durationMinutes: 1, negativeMarking: true };
const QUIZZES = [QUIZ, TIMED_QUIZ];

export const QUESTIONS = [
  { id: 1, questionTitle: "Which keyword inherits a class?", option1: "extends", option2: "implements", option3: "inherits", option4: "super", answer: "extends" },
  { id: 2, questionTitle: "Size of an int in Java?", option1: "16 bits", option2: "32 bits", option3: "64 bits", option4: "8 bits", answer: "32 bits" },
  { id: 3, questionTitle: "Which collection keeps insertion order?", option1: "HashSet", option2: "TreeSet", option3: "LinkedHashSet", option4: "EnumSet", answer: "LinkedHashSet" },
];

export type MockState = {
  profileTheme: string | null;
  attempts: object[];
};

export async function mockGateway(page: Page): Promise<MockState> {
  const state: MockState = { profileTheme: null, attempts: [] };
  const json = (route: Route, body: unknown, status = 200) =>
    route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

  await page.route(`${API}/**`, async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const method = req.method();

    if (method === "POST" && path === "/auth/register") {
      const { username, email } = req.postDataJSON();
      return json(route, { id: 1, username, email }, 201);
    }
    if (method === "POST" && path === "/auth/login") {
      const { username } = req.postDataJSON();
      return json(route, { token: fakeJwt(username), username });
    }
    if (path === "/quiz/all") return json(route, QUIZZES.map((q) => ({ ...q, numberOfQuestions: QUESTIONS.length })));
    if (path === "/question/categories") return json(route, [{ category: "java", count: QUESTIONS.length }]);
    const getMatch = path.match(/^\/quiz\/get\/(\d+)$/);
    const toGet = getMatch && QUIZZES.find((q) => q.id === Number(getMatch[1]));
    if (toGet) {
      // The real endpoint never sends answers
      const questions = QUESTIONS.map((q) => ({
        id: q.id,
        questionTitle: q.questionTitle,
        option1: q.option1,
        option2: q.option2,
        option3: q.option3,
        option4: q.option4,
      }));
      const { id, title, durationMinutes, negativeMarking } = toGet;
      return json(route, { id, title, durationMinutes, negativeMarking, questions });
    }
    const submitMatch = path.match(/^\/quiz\/submit\/(\d+)$/);
    const toSubmit = submitMatch && QUIZZES.find((q) => q.id === Number(submitMatch[1]));
    if (method === "POST" && toSubmit) {
      const responses: { id: number; response: string }[] = req.postDataJSON();
      // Like the real service: only submitted questions are reviewed; skipped ones cost nothing
      const results = QUESTIONS.flatMap((q) => {
        const chosen = responses.find((r) => r.id === q.id)?.response;
        return chosen === undefined ? [] : [{ id: q.id, chosen, answer: q.answer, correct: chosen === q.answer, hint: null }];
      });
      const correct = results.filter((r) => r.correct).length;
      const wrong = results.length - correct;
      const { negativeMarking } = toSubmit;
      const score = negativeMarking ? Math.round(((3 * correct - wrong) / 3) * 100) / 100 : correct;
      const attempt = {
        id: state.attempts.length + 1,
        quizId: toSubmit.id,
        quizTitle: toSubmit.title,
        category: toSubmit.category,
        score,
        correct,
        wrong,
        negativeMarking,
        total: QUESTIONS.length,
        submittedAt: new Date().toISOString(),
      };
      state.attempts.unshift(attempt);
      return json(route, {
        attemptId: attempt.id,
        score,
        total: QUESTIONS.length,
        correct,
        wrong,
        negativeMarking,
        results,
      });
    }
    if (path === "/quiz/attempts") return json(route, state.attempts);
    if (method === "PUT" && path === "/user/profile/theme") {
      state.profileTheme = req.postDataJSON().theme;
      return json(route, profile(state.profileTheme));
    }
    if (path === "/user/profile") return json(route, profile(state.profileTheme));

    return json(route, { error: `not mocked: ${method} ${path}` }, 404);
  });
  return state;
}

function profile(theme: string | null) {
  return {
    userId: 1,
    username: "e2e_mock",
    email: "e2e_mock@example.com",
    fullName: null,
    college: null,
    branch: null,
    graduationYear: null,
    age: null,
    targetExam: null,
    targetYear: null,
    bio: null,
    theme,
    updatedAt: null,
  };
}
