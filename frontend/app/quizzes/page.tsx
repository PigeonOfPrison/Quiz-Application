"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { RequireAuth } from "@/components/RequireAuth";
import { ButtonLink, ErrorNote, PageTitle, Skeleton } from "@/components/ui";
import { bestByQuiz } from "@/features/dashboard/stats";
import { data } from "@/lib/data";
import { formatScore } from "@/lib/format";

function QuizCatalogue() {
  const quizzes = useQuery({ queryKey: ["quizzes"], queryFn: data.listQuizzes });
  const attempts = useQuery({ queryKey: ["attempts"], queryFn: data.listAttempts });
  const [category, setCategory] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const best = bestByQuiz(attempts.data ?? []);
  const categories = [...new Set((quizzes.data ?? []).map((q) => q.category).filter(Boolean))] as string[];
  const shown = (quizzes.data ?? []).filter(
    (q) =>
      (!category || q.category === category) && (!search || q.title.toLowerCase().includes(search.toLowerCase())),
  );

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageTitle eyebrow="Catalogue">Quizzes</PageTitle>
        <ButtonLink href="/create/" className="mb-6">
          + New quiz
        </ButtonLink>
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <input
          type="search"
          placeholder="Search quizzes"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search quizzes"
          className="w-full rounded-token border border-rule bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent sm:w-64"
        />
        {categories.length > 0 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
            {[null, ...categories].map((c) => (
              <button
                key={c ?? "all"}
                onClick={() => setCategory(c)}
                aria-pressed={category === c}
                className={`interactive rounded-full border px-3 py-1 text-sm ${
                  category === c ? "border-accent bg-accent text-accent-ink" : "border-rule text-ink-muted hover:border-ink-muted hover:bg-ink/5 hover:text-ink"
                }`}
              >
                {c ?? "All"}
              </button>
            ))}
          </div>
        )}
      </div>

      {quizzes.isPending && <Skeleton lines={5} />}
      <ErrorNote error={quizzes.error} />
      {quizzes.isSuccess && shown.length === 0 && (
        <p className="text-ink-muted">
          {quizzes.data.length === 0 ? (
            <>
              No quizzes yet. <Link className="link" href="/create/">Create the first one</Link>.
            </>
          ) : (
            "No quizzes match."
          )}
        </p>
      )}

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((q) => {
          const b = best.get(q.id);
          return (
            <li key={q.id}>
              <Link
                href={`/play/?quiz=${q.id}`}
                className="interactive group flex h-full flex-col rounded-token border border-rule bg-surface p-5 hover:-translate-y-0.5 hover:border-accent hover:shadow-md"
              >
                <div className="flex items-center justify-between font-mono text-xs text-ink-muted">
                  <span className="uppercase tracking-widest">{q.category ?? "General"}</span>
                  <span>#{q.id}</span>
                </div>
                <h2 className="mt-3 font-serif text-xl leading-snug font-semibold group-hover:underline">{q.title}</h2>
                <div className="mt-auto flex items-center justify-between pt-6 text-sm">
                  <span className="text-ink-muted">
                    {q.numberOfQuestions} questions
                    {q.durationMinutes !== null && ` · ${q.durationMinutes} min`}
                    {q.negativeMarking && " · −⅓ marking"}
                  </span>
                  {b ? (
                    <span className="font-mono text-correct">
                      Best {formatScore(b.score)}/{b.total}
                    </span>
                  ) : (
                    <span className="text-accent">Start →</span>
                  )}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export default function QuizzesPage() {
  return (
    <RequireAuth>
      <QuizCatalogue />
    </RequireAuth>
  );
}
