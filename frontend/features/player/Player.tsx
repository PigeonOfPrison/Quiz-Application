"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button, ErrorNote } from "@/components/ui";
import { data, type Answers, type PlayableQuiz, type PracticeQuiz } from "@/lib/data";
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

/**
 * Plays a saved quiz (scored by the backend, stored as an attempt) or, with
 * `practice`, a practice round scored in the browser and never saved.
 */
export function Player({ quiz, practice }: { quiz: PlayableQuiz | PracticeQuiz; practice?: boolean }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [marked, setMarked] = useState<Set<number>>(new Set());
  const [visited, setVisited] = useState<Set<number>>(new Set([quiz.questions[0]?.id]));
  const [seconds, setSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const total = quiz.questions.length;
  const q = quiz.questions[index];
  const answeredCount = Object.keys(answers).length;

  useEffect(() => {
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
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

  const choose = useCallback(
    (option: string) => setAnswers((a) => ({ ...a, [q.id]: option })),
    [q],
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

  async function submit() {
    const unanswered = total - answeredCount;
    if (unanswered > 0 && !window.confirm(`${unanswered} question(s) unanswered. Submit anyway?`)) return;
    setSubmitting(true);
    setError(null);
    try {
      let result;
      if (practice && "key" in quiz) {
        result = scorePractice(quiz, answers);
      } else {
        result = await data.submit(quiz.id, answers);
        // A new attempt exists now: drop cached attempt lists so dashboard/catalogue/profile refetch
        await queryClient.invalidateQueries({ queryKey: ["attempts"] });
      }
      const key = saveResult({ quizId: quiz.id, seconds, questions: quiz.questions, result, practice });
      router.push(`/result/?attempt=${key}`);
    } catch (err) {
      setError(err);
      setSubmitting(false);
    }
  }

  // Keyboard: 1-4 answer, ←/→ move, M marks for review
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= q.options.length) choose(q.options[n - 1]);
      else if (e.key === "ArrowRight") go(index + 1);
      else if (e.key === "ArrowLeft") go(index - 1);
      else if (e.key.toLowerCase() === "m") toggleMark();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [q, index, choose, go, toggleMark]);

  function statusOf(id: number): Status {
    if (marked.has(id)) return "review";
    if (answers[id] !== undefined) return "answered";
    if (visited.has(id)) return "visited";
    return "fresh";
  }

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
      <article className="max-w-4xl">
        <div className="mb-4 flex items-baseline justify-between border-b border-rule pb-3">
          <p className="font-mono text-sm text-ink-muted">
            Question <span className="text-2xl text-ink">{String(index + 1).padStart(2, "0")}</span> / {total}
          </p>
          <p className="font-mono text-sm text-ink-muted" aria-label="Time elapsed">
            {mm}:{ss}
          </p>
        </div>

        <h2 className="font-serif text-2xl leading-snug">{q.text}</h2>

        <ol className="mt-6 space-y-3">
          {q.options.map((opt, i) => {
            const selected = answers[q.id] === opt;
            return (
              <li key={i}>
                <button
                  onClick={() => choose(opt)}
                  aria-pressed={selected}
                  className={`interactive flex w-full items-center gap-4 rounded-token border px-4 py-3 text-left ${
                    selected ? "border-accent bg-surface" : "border-rule hover:border-ink-muted hover:bg-ink/5"
                  }`}
                >
                  {/* OMR bubble: fills in when chosen */}
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 font-mono text-xs ${
                      selected ? "border-accent bg-accent text-accent-ink" : "border-ink-muted text-ink-muted"
                    }`}
                  >
                    {LETTERS[i]}
                  </span>
                  <span>{opt}</span>
                  <kbd className="ml-auto hidden font-mono text-xs text-ink-muted sm:inline">{i + 1}</kbd>
                </button>
              </li>
            );
          })}
        </ol>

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
            <Button onClick={submit} disabled={submitting}>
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
        <div className="grid grid-cols-8 gap-2 sm:grid-cols-10 lg:grid-cols-6">
          {quiz.questions.map((qq, i) => (
            <button
              key={qq.id}
              onClick={() => go(i)}
              aria-label={`Question ${i + 1}, ${statusOf(qq.id)}`}
              aria-current={i === index}
              className={`interactive h-9 rounded-token border font-mono text-sm hover:brightness-110 hover:ring-1 hover:ring-ink-muted ${statusStyle[statusOf(qq.id)]} ${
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
          <li className="pt-1 font-mono">1–4 answer · ←/→ move · M mark</li>
        </ul>
        <Button onClick={submit} disabled={submitting} className="mt-6 w-full">
          Submit test
        </Button>
      </aside>
    </div>
  );
}
