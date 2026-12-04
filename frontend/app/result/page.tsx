"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ButtonLink, PageTitle, Panel, Skeleton } from "@/components/ui";
import { RichText } from "@/features/content/RichText";
import { loadResult, type StoredResult } from "@/features/player/resultStore";
import { BookmarkButton } from "@/features/revision/BookmarkButton";
import { formatScore } from "@/lib/format";
import type { ReviewItem } from "@/lib/schemas";

const LETTERS = ["A", "B", "C", "D"];

/** "1,3" -> {1, 3}. Results stored before B3 hold option text, which matches no number. */
function chosenOptions(r: ReviewItem | undefined) {
  return new Set((r?.chosen ?? "").split(",").map(Number).filter((n) => n >= 1 && n <= 4));
}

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
  // Only wrong MCQ answers are negatively marked (GATE rules); results before B3 have no type
  const penalised = result.results.filter((r) => r.chosen && !r.correct && (r.type ?? "MCQ") === "MCQ").length;
  const penalty = result.negativeMarking ? penalised / 3 : 0;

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
              Negative marking: {correct} − {penalised}/3 = {formatScore(result.score)} (−{formatScore(penalty)})
              {penalised < wrong && " · wrong MSQ and NAT answers cost nothing"}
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
            const type = q.type ?? "MCQ";
            const verdict = !r?.chosen ? "Skipped" : r.correct ? "Correct" : "Wrong";
            const tone = !r?.chosen ? "text-ink-muted" : r.correct ? "text-correct" : "text-wrong";
            const right = new Set(r?.correctOptions ?? []);
            const chosen = chosenOptions(r);
            return (
              <li key={q.id} className="border-l-2 border-rule pl-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-mono text-xs text-ink-muted">
                    Q{i + 1} · {type} · <span className={tone}>{verdict}</span>
                  </p>
                  {!practice && <BookmarkButton questionId={q.id} />}
                </div>
                <RichText text={q.text} plain={practice} className="mt-1 font-serif text-lg" />
                {type === "NAT" ? (
                  <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 font-mono text-sm">
                    <dt className="text-ink-muted">Your answer</dt>
                    <dd className={r?.chosen ? (r.correct ? "text-correct" : "text-wrong") : "text-ink-muted"}>
                      {r?.chosen ?? "skipped"}
                    </dd>
                    <dt className="text-ink-muted">Accepted</dt>
                    <dd className="text-correct">{r?.answer ?? "?"}</dd>
                  </dl>
                ) : (
                  <ul className="mt-2 space-y-1 text-sm">
                    {q.options.map((opt, oi) => {
                      const isAnswer = right.has(oi + 1);
                      const isChosen = chosen.has(oi + 1);
                      // A right option you missed in an MSQ is still marked right, without "your pick"
                      const optionTone = isAnswer ? "text-correct" : isChosen ? "text-wrong line-through" : "text-ink-muted";
                      return (
                        <li key={oi} className={`flex gap-2 ${optionTone}`}>
                          <span className="shrink-0 font-mono">
                            {isAnswer ? "✓" : isChosen ? "✗" : "·"} {LETTERS[oi]}
                          </span>
                          <RichText text={opt} inline plain={practice} className="min-w-0" />
                          {isChosen && <span className="shrink-0 font-mono text-xs text-ink-muted">your pick</span>}
                        </li>
                      );
                    })}
                  </ul>
                )}
                {r?.hint && <p className="mt-2 text-sm italic text-ink-muted">Hint: {r.hint}</p>}
                {r?.explanation && (
                  <div className="mt-3 rounded-token border border-rule bg-surface px-4 py-3 text-sm">
                    <p className="mb-1 font-mono text-xs uppercase tracking-widest text-ink-muted">Explanation</p>
                    <RichText text={r.explanation} />
                  </div>
                )}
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
