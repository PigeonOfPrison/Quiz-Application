import type { Page, Route } from "@playwright/test";

// An in-memory stand-in for the API gateway, wired in with page.route.

const API = "http://localhost:8765";

/** Unsigned JWT with a far-future exp: the frontend only reads exp; the real gateway verifies. */
function fakeJwt(username: string) {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b64({ alg: "none" })}.${b64({ sub: username, exp: 4102444800 })}.sig`;
}

type MockQuestion = {
  id: number;
  type: "MCQ" | "MSQ" | "NAT";
  questionTitle: string;
  options: [string, string, string, string] | null;
  /** MCQ/MSQ: right option numbers */
  answerOptions: number[];
  /** NAT: accepted range */
  answerMin?: number;
  answerMax?: number;
  answer: string;
  explanation?: string;
};

const mcq = (id: number, questionTitle: string, options: [string, string, string, string], right: number): MockQuestion => ({
  id,
  type: "MCQ",
  questionTitle,
  options,
  answerOptions: [right],
  answer: options[right - 1],
});

export const QUESTIONS: MockQuestion[] = [
  mcq(1, "Which keyword inherits a class?", ["extends", "implements", "inherits", "super"], 1),
  mcq(2, "Size of an int in Java?", ["16 bits", "32 bits", "64 bits", "8 bits"], 2),
  mcq(3, "Which collection keeps insertion order?", ["HashSet", "TreeSet", "LinkedHashSet", "EnumSet"], 3),
];

/** B3: one question of each type, with maths, a code block and explanations. */
export const GATE_QUESTIONS: MockQuestion[] = [
  {
    ...mcq(11, "If $x^2 = 9$ and $x > 0$, what is $x$?", ["$3$", "$-3$", "$9$", "$\\sqrt{3}$"], 1),
    explanation: "$\\sqrt{9} = 3$; the root $-3$ is excluded by $x > 0$.",
  },
  {
    id: 12,
    type: "MSQ",
    questionTitle: "After this code runs, which statements are true?\n\n```java\nint[] a = {1, 2, 3};\nint s = 0;\nfor (int x : a) s += x;\n```",
    options: ["`s` is 6", "`a.length` is 3", "`s` is 3", "`a[3]` is 3"],
    answerOptions: [1, 2],
    answer: "`s` is 6; `a.length` is 3",
    explanation: "The loop adds **1 + 2 + 3**. Arrays are zero-indexed, so `a[3]` throws.",
  },
  {
    id: 13,
    type: "NAT",
    // $$ on their own lines: display maths (inline $$...$$ in a sentence stays inline)
    questionTitle: "Evaluate, to two decimal places:\n\n$$\n\\int_0^1 2x \\, dx\n$$",
    options: null,
    answerOptions: [],
    answerMin: 0.99,
    answerMax: 1.01,
    answer: "0.99 to 1.01",
    explanation: "$\\int_0^1 2x \\, dx = [x^2]_0^1 = 1$",
  },
];

export const QUIZ = { id: 7, title: "Java warm-up", category: "java", durationMinutes: null, negativeMarking: false, questions: QUESTIONS };
/** Same questions, as a 1-minute exam with negative marking. Listed second, so "first quiz" flows stay untimed. */
export const TIMED_QUIZ = { id: 8, title: "Java sprint", category: "java", durationMinutes: 1, negativeMarking: true, questions: QUESTIONS };
/** MCQ + MSQ + NAT, negatively marked: only a wrong MCQ answer costs marks. */
export const GATE_QUIZ = { id: 9, title: "GATE mix", category: "gate", durationMinutes: null, negativeMarking: true, questions: GATE_QUESTIONS };
const QUIZZES = [QUIZ, TIMED_QUIZ, GATE_QUIZ];

/** Same rules as question-service's AnswerKey: option numbers (MSQ all-or-nothing) or a NAT range. */
function isCorrect(q: MockQuestion, response: string) {
  if (q.type === "NAT") {
    const n = Number(response);
    return response.trim() !== "" && !Number.isNaN(n) && n >= q.answerMin! && n <= q.answerMax!;
  }
  const chosen = [...new Set(response.split(",").map(Number))].sort();
  return chosen.join(",") === [...q.answerOptions].sort().join(",");
}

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
    if (path === "/quiz/all")
      return json(
        route,
        QUIZZES.map(({ questions, ...q }) => ({ ...q, numberOfQuestions: questions.length })),
      );
    if (path === "/question/categories")
      return json(route, [
        { category: "gate", count: GATE_QUESTIONS.length },
        { category: "java", count: QUESTIONS.length },
      ]);
    const getMatch = path.match(/^\/quiz\/get\/(\d+)$/);
    const toGet = getMatch && QUIZZES.find((q) => q.id === Number(getMatch[1]));
    if (toGet) {
      // The real endpoint never sends answers
      const questions = toGet.questions.map((q) => ({
        id: q.id,
        questionTitle: q.questionTitle,
        type: q.type,
        option1: q.options?.[0] ?? null,
        option2: q.options?.[1] ?? null,
        option3: q.options?.[2] ?? null,
        option4: q.options?.[3] ?? null,
      }));
      const { id, title, durationMinutes, negativeMarking } = toGet;
      return json(route, { id, title, durationMinutes, negativeMarking, questions });
    }
    const submitMatch = path.match(/^\/quiz\/submit\/(\d+)$/);
    const toSubmit = submitMatch && QUIZZES.find((q) => q.id === Number(submitMatch[1]));
    if (method === "POST" && toSubmit) {
      const responses: { id: number; response: string }[] = req.postDataJSON();
      // Like the real service: only submitted questions are reviewed; skipped ones cost nothing
      const results = toSubmit.questions.flatMap((q) => {
        const chosen = responses.find((r) => r.id === q.id)?.response;
        if (chosen === undefined) return [];
        return [
          {
            id: q.id,
            type: q.type,
            chosen,
            correctOptions: q.answerOptions,
            answerMin: q.answerMin ?? null,
            answerMax: q.answerMax ?? null,
            answer: q.answer,
            correct: isCorrect(q, chosen),
            hint: null,
            explanation: q.explanation ?? null,
          },
        ];
      });
      const correct = results.filter((r) => r.correct).length;
      const wrong = results.length - correct;
      const penalised = results.filter((r) => !r.correct && r.type === "MCQ").length;
      const { negativeMarking } = toSubmit;
      const score = negativeMarking ? Math.round(((3 * correct - penalised) / 3) * 100) / 100 : correct;
      const attempt = {
        id: state.attempts.length + 1,
        quizId: toSubmit.id,
        quizTitle: toSubmit.title,
        category: toSubmit.category,
        score,
        correct,
        wrong,
        negativeMarking,
        total: toSubmit.questions.length,
        submittedAt: new Date().toISOString(),
      };
      state.attempts.unshift(attempt);
      return json(route, {
        attemptId: attempt.id,
        score,
        total: toSubmit.questions.length,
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
