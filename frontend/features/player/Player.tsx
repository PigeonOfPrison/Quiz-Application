"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, ErrorNote } from "@/components/ui";
import { RichText } from "@/features/content/RichText";
import { BookmarkButton } from "@/features/revision/BookmarkButton";
import { data, type Answers, type PlayableQuiz, type PracticeQuiz, type QuestionType } from "@/lib/data";
import { formatClock } from "@/lib/format";
import { scorePractice } from "./practice";
import { saveResult } from "./resultStore";

type Status = "answered" | "review" | "visited" | "fresh";

const statusStyle: Record<Status, string> = {
  answered: "bg-accent text-accent-ink border-accent",
  review: "border-review text-review border-2",
  visited: "border-wrong/60 text-ink",
  fresh: "border-rule text-ink-muted",
};

const LETTERS = ["A", "B", "C", "D"];

const TYPE_LABEL: Record<QuestionType, string> = {
  MCQ: "MCQ · one answer",
  MSQ: "MSQ · one or more answers",
  NAT: "NAT · type a number",
};

/** What a NAT box accepts while typing: an optional minus, digits, one decimal point. */
const NUMBER_SO_FAR = /^-?\d*\.?\d*$/;
/** A NAT response that counts (and is sent): "-", "." and "" don't. */
const COMPLETE_NUMBER = /^-?(\d+\.?\d*|\.\d+)$/;

type Question = PlayableQuiz["questions"][number];

function isAnswered(question: Question, response: string | undefined) {
  if (!response) return false;
  return question.type !== "NAT" || COMPLETE_NUMBER.test(response);
}

/** "1,3" -> {1, 3} */
function optionSet(response: string | undefined) {
  return new Set((response ?? "").split(",").filter(Boolean).map(Number));
}

/** Countdown colour: calm, then the review colour at 10 min left, then the wrong colour at 2 min. */
function clockTone(remaining: number | null) {
  if (remaining === null) return "text-ink-muted";
  if (remaining <= 120) return "text-wrong";
  if (remaining <= 600) return "text-review";
  return "text-ink";
}

/**
 * Plays a saved quiz (scored by the backend, stored as an attempt) or, with
 * `practice`, a practice round scored in the browser and never saved.
 * A quiz with a duration counts down and submits itself at 0; anything else
 * (practice rounds included) counts up.
 */
export function Player({ quiz, practice }: { quiz: PlayableQuiz | PracticeQuiz; practice?: boolean }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [marked, setMarked] = useState<Set<number>>(new Set());
  const [visited, setVisited] = useState<Set<number>>(new Set([quiz.questions[0]?.id]));
  // Time comes from the wall clock, not from counting ticks, so a throttled
  // background tab can't stretch the limit.
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(startedAt);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const submittedRef = useRef(false);
  const autoSubmittedRef = useRef(false);

  const total = quiz.questions.length;
  const q = quiz.questions[index];
  const answeredCount = quiz.questions.filter((qq) => isAnswered(qq, answers[qq.id])).length;

  const limit = !practice && quiz.durationMinutes ? quiz.durationMinutes * 60 : null;
  const elapsed = Math.floor((now - startedAt) / 1000);
  const remaining = limit === null ? null : Math.max(0, limit - elapsed);
  const timeUp = remaining === 0;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  const go = useCallback(
    (i: number) => {
      const next = Math.max(0, Math.min(total - 1, i));
      setIndex(next);
      setVisited((v) => new Set(v).add(quiz.questions[next].id));
    },
    [total, quiz.questions],
  );

  /** Sets (or, with "", clears) the response to the current question. */
  const respond = useCallback(
    (response: string) => {
      if (timeUp) return;
      setAnswers((a) => {
        const next = { ...a };
        if (response === "") delete next[q.id];
        else next[q.id] = response;
        return next;
      });
    },
    [q, timeUp],
  );

  /** Option n (1-4): picks it for MCQ, toggles it for MSQ. */
  const pickOption = useCallback(
    (n: number) => {
      if (q.type !== "MSQ") return respond(String(n));
      const chosen = optionSet(answers[q.id]);
      if (chosen.has(n)) chosen.delete(n);
      else chosen.add(n);
      respond([...chosen].sort((x, y) => x - y).join(","));
    },
    [q, answers, respond],
  );

  const toggleMark = useCallback(
    () =>
      setMarked((m) => {
        const n = new Set(m);
        if (n.has(q.id)) n.delete(q.id);
        else n.add(q.id);
        return n;
      }),
    [q],
  );

  const submit = useCallback(
    async (auto = false) => {
      if (submittedRef.current) return;
      const unanswered = total - answeredCount;
      // Once time is up there's nothing to go back to, so no confirm dialog
      if (!auto && !timeUp && unanswered > 0 && !window.confirm(`${unanswered} question(s) unanswered. Submit anyway?`))
        return;
      submittedRef.current = true;
      setSubmitting(true);
      setError(null);
      const spent = Math.floor((Date.now() - startedAt) / 1000);
      const seconds = limit === null ? spent : Math.min(spent, limit);
      // Half-typed NAT numbers ("-", "3.") count as skipped: send only real responses
      const responses: Answers = Object.fromEntries(
        quiz.questions.filter((qq) => isAnswered(qq, answers[qq.id])).map((qq) => [qq.id, answers[qq.id]]),
      );
      try {
        let result;
        if (practice && "key" in quiz) {
          result = scorePractice(quiz, responses);
        } else {
          result = await data.submit(quiz.id, responses);
          // A new attempt exists now: drop cached attempt lists so dashboard/catalogue/profile refetch,
          // and the mistakes queue, which this attempt's answers just changed
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["attempts"] }),
            queryClient.invalidateQueries({ queryKey: ["mistakes"] }),
          ]);
        }
        const key = saveResult({ quizId: quiz.id, seconds, questions: quiz.questions, result, practice });
        router.push(`/result/?attempt=${key}`);
      } catch (err) {
        // Leave it to the Submit button: no automatic retries against a failing backend
        submittedRef.current = false;
        setError(err);
        setSubmitting(false);
      }
    },
    [total, answeredCount, timeUp, startedAt, limit, practice, quiz, answers, queryClient, router],
  );

  // Time's up: submit what there is, once
  useEffect(() => {
    if (timeUp && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      void submit(true);
    }
  }, [timeUp, submit]);

  // Keyboard: 1-4 answer (toggle for MSQ; NAT has its own box), ←/→ move, M marks for review
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey || timeUp) return;
      const n = Number(e.key);
      if (n >= 1 && n <= q.options.length) pickOption(n);
      else if (e.key === "ArrowRight") go(index + 1);
      else if (e.key === "ArrowLeft") go(index - 1);
      else if (e.key.toLowerCase() === "m") toggleMark();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [q, index, pickOption, go, toggleMark, timeUp]);

  function statusOf(question: Question): Status {
    if (marked.has(question.id)) return "review";
    if (isAnswered(question, answers[question.id])) return "answered";
    if (visited.has(question.id)) return "visited";
    return "fresh";
  }


  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
      <article className="max-w-4xl">
        <div className="mb-4 flex items-baseline justify-between border-b border-rule pb-3">
          <p className="font-mono text-sm text-ink-muted">
            Question <span className="text-2xl text-ink">{String(index + 1).padStart(2, "0")}</span> / {total}
          </p>
          {remaining === null ? (
            <p role="timer" className="font-mono text-sm text-ink-muted" aria-label="Time elapsed">
              {formatClock(elapsed)}
            </p>
          ) : (
            <p role="timer" className={`font-mono text-lg font-semibold ${clockTone(remaining)}`} aria-label="Time left">
              {formatClock(remaining)}
            </p>
          )}
        </div>

        {timeUp && (
          <p role="status" className="mb-4 rounded-token border border-wrong px-4 py-2 text-sm text-wrong">
            Time&apos;s up. {submitting ? "Submitting your answers…" : "Your answers are locked; submit them below."}
          </p>
        )}

        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">{TYPE_LABEL[q.type]}</p>
          {/* Practice rounds number their questions themselves, so there is nothing to bookmark */}
          {!practice && <BookmarkButton questionId={q.id} />}
        </div>
        {/* A div, not an h2: Markdown can put paragraphs and code blocks in the question */}
        <div role="heading" aria-level={2} className="font-serif text-2xl leading-snug">
          <RichText key={q.id} text={q.text} plain={practice} />
        </div>

        {q.type === "NAT" ? (
          <div className="mt-6 max-w-xs">
            <label htmlFor={`nat-${q.id}`} className="mb-2 block text-sm text-ink-muted">
              Your answer
            </label>
            <input
              key={q.id}
              id={`nat-${q.id}`}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="e.g. 2.5"
              value={answers[q.id] ?? ""}
              disabled={timeUp}
              onChange={(e) => {
                const v = e.target.value.trim();
                if (NUMBER_SO_FAR.test(v)) respond(v);
              }}
              className="interactive w-full rounded-token border border-rule bg-surface px-4 py-3 font-mono text-lg text-ink hover:border-ink-muted focus:border-accent disabled:opacity-50"
            />
            <p className="mt-2 text-xs text-ink-muted">Numbers only; use a point for decimals. Leave empty to skip.</p>
          </div>
        ) : (
          <ol className="mt-6 space-y-3">
            {q.options.map((opt, i) => {
              const multi = q.type === "MSQ";
              const selected = multi ? optionSet(answers[q.id]).has(i + 1) : answers[q.id] === String(i + 1);
              return (
                <li key={i}>
                  <button
                    onClick={() => pickOption(i + 1)}
                    disabled={timeUp}
                    role={multi ? "checkbox" : undefined}
                    aria-checked={multi ? selected : undefined}
                    aria-pressed={multi ? undefined : selected}
                    className={`interactive flex w-full items-center gap-4 rounded-token border px-4 py-3 text-left ${
                      selected ? "border-accent bg-surface" : "border-rule hover:border-ink-muted hover:bg-ink/5"
                    }`}
                  >
                    {/* OMR bubble (MCQ) or box (MSQ): fills in when chosen */}
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center border-2 font-mono text-xs ${
                        multi ? "rounded-token" : "rounded-full"
                      } ${selected ? "border-accent bg-accent text-accent-ink" : "border-ink-muted text-ink-muted"}`}
                    >
                      {multi && selected ? "✓" : LETTERS[i]}
                    </span>
                    <RichText key={`${q.id}-${i}`} text={opt} inline plain={practice} className="min-w-0" />
                    <kbd className="ml-auto hidden font-mono text-xs text-ink-muted sm:inline">{i + 1}</kbd>
                  </button>
                </li>
              );
            })}
          </ol>
        )}

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Button variant="ghost" onClick={() => go(index - 1)} disabled={index === 0}>
            ← Previous
          </Button>
          <Button variant="ghost" onClick={toggleMark}>
            {marked.has(q.id) ? "Unmark" : "Mark for review"}
          </Button>
          {index < total - 1 ? (
            <Button onClick={() => go(index + 1)}>Next →</Button>
          ) : (
            <Button onClick={() => submit()} disabled={submitting}>
              {submitting ? "Submitting…" : "Submit"}
            </Button>
          )}
        </div>
        <div className="mt-4">
          <ErrorNote error={error} />
        </div>
      </article>

      <aside className="rounded-token border border-rule bg-surface p-5 lg:sticky lg:top-24 lg:self-start">
        <p className="mb-3 font-mono text-xs uppercase tracking-widest text-ink-muted">
          Palette · {answeredCount}/{total} answered
        </p>
        {(limit !== null || (!practice && quiz.negativeMarking)) && (
          <p className="mb-3 text-xs text-ink-muted">
            {limit !== null && `${quiz.durationMinutes} min; submits itself when the clock reaches 00:00. `}
            {!practice &&
              quiz.negativeMarking &&
              "Negative marking: a wrong MCQ answer costs ⅓ mark; MSQ, NAT and skipped questions cost nothing."}
          </p>
        )}
        <div className="grid grid-cols-8 gap-2 sm:grid-cols-10 lg:grid-cols-6">
          {quiz.questions.map((qq, i) => (
            <button
              key={qq.id}
              onClick={() => go(i)}
              aria-label={`Question ${i + 1}, ${statusOf(qq)}`}
              aria-current={i === index}
              className={`interactive h-9 rounded-token border font-mono text-sm hover:brightness-110 hover:ring-1 hover:ring-ink-muted ${statusStyle[statusOf(qq)]} ${
                i === index ? "ring-2 ring-ink ring-offset-2 ring-offset-paper" : ""
              }`}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <ul className="mt-4 space-y-1.5 text-xs text-ink-muted">
          <li className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm bg-accent" /> Answered
          </li>
          <li className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm border border-wrong/60" /> Seen, not answered
          </li>
          <li className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm border-2 border-review" /> Marked for review
          </li>
          <li className="pt-1 font-mono">1–4 answer (toggle in MSQ) · ←/→ move · M mark</li>
        </ul>
        <Button onClick={() => submit()} disabled={submitting} className="mt-6 w-full">
          Submit test
        </Button>
      </aside>
    </div>
  );
}
