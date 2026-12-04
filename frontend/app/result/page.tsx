"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ButtonLink, PageTitle, Panel, Skeleton } from "@/components/ui";
import { loadResult, type StoredResult } from "@/features/player/resultStore";
import { formatScore } from "@/lib/format";

function ResultView() {
  const key = useSearchParams().get("attempt") ?? "";
  const [stored, setStored] = useState<StoredResult | null | undefined>(undefined);

  useEffect(() => setStored(loadResult(key)), [key]);

  if (stored === undefined) return <Skeleton />;
  if (stored === null)
    return (
      <div className="space-y-4">
        <p className="text-ink-muted">This review is no longer available. Results are kept for this tab only.</p>
        <ButtonLink href="/dashboard/" variant="ghost">
          See your dashboard
        </ButtonLink>
      </div>
    );

  const { result, questions, seconds, quizId, practice } = stored;
  const byId = new Map(result.results.map((r) => [r.id, r]));
  const pct = result.total ? Math.round((result.score / result.total) * 100) : 0;
  // Results stored before B2 have no counts: derive them from the review
  const correct = result.correct ?? result.results.filter((r) => r.correct).length;
  const wrong = result.wrong ?? result.results.filter((r) => r.chosen && !r.correct).length;
  const skipped = result.total - correct - wrong;
  const penalty = result.negativeMarking ? wrong / 3 : 0;

  return (
    <div className="space-y-8">
      <PageTitle
        eyebrow={`${practice ? "Quick trivia · not saved" : `Quiz #${quizId}`} · ${Math.floor(seconds / 60)}m ${seconds % 60}s`}
      >
        Result
      </PageTitle>

      <Panel className="flex flex-wrap items-end gap-8">
        <p className="font-mono">
          <span className="font-serif text-6xl font-semibold text-mark">{formatScore(result.score)}</span>
          <span className="text-2xl text-ink-muted"> / {result.total}</span>
        </p>
        <div className="space-y-1 font-mono text-sm text-ink-muted">
          <p>{pct}%</p>
          <p>
            <span className="text-correct">{correct} correct</span> · <span className="text-wrong">{wrong} wrong</span> ·{" "}
            {skipped} skipped
          </p>
          {result.negativeMarking && (
            <p>
              Negative marking: {correct} − {wrong}/3 = {formatScore(result.score)} (−{formatScore(penalty)})
            </p>
          )}
        </div>
        <div className="ml-auto flex gap-3">
          <ButtonLink href={practice ? "/trivia/" : `/play/?quiz=${quizId}`} variant="ghost">
            {practice ? "Another round" : "Retry"}
          </ButtonLink>
          <ButtonLink href="/quizzes/">Next quiz</ButtonLink>
        </div>
      </Panel>

      <section>
        <h2 className="mb-4 font-serif text-2xl font-semibold">Review</h2>
        <ol className="space-y-4">
          {questions.map((q, i) => {
            const r = byId.get(q.id);
            const verdict = !r?.chosen ? "Skipped" : r.correct ? "Correct" : "Wrong";
            const tone = !r?.chosen ? "text-ink-muted" : r.correct ? "text-correct" : "text-wrong";
            return (
              <li key={q.id} className="border-l-2 border-rule pl-4">
                <p className="font-mono text-xs text-ink-muted">
                  Q{i + 1} · <span className={tone}>{verdict}</span>
                </p>
                <p className="mt-1 font-serif text-lg">{q.text}</p>
                <ul className="mt-2 space-y-1 text-sm">
                  {q.options.map((opt) => {
                    const isAnswer = opt === r?.answer;
                    const isChosen = opt === r?.chosen;
                    return (
                      <li
                        key={opt}
                        className={isAnswer ? "text-correct" : isChosen ? "text-wrong line-through" : "text-ink-muted"}
                      >
                        {isAnswer ? "✓ " : isChosen ? "✗ " : "· "}
                        {opt}
                      </li>
                    );
                  })}
                </ul>
                {r?.hint && <p className="mt-2 text-sm italic text-ink-muted">Hint: {r.hint}</p>}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

export default function ResultPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <ResultView />
    </Suspense>
  );
}
