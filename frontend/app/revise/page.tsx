"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { RequireAuth } from "@/components/RequireAuth";
import { Button, ButtonLink, ErrorNote, PageTitle, Panel, Skeleton } from "@/components/ui";
import { RichText } from "@/features/content/RichText";
import { BookmarkButton } from "@/features/revision/BookmarkButton";
import { useBookmarks } from "@/features/revision/useBookmarks";
import { data, type PlayQuestion } from "@/lib/data";
import { questionFirstLine } from "@/lib/format";

/** A practice quiz holds at most this many questions (quiz-service's limit). */
const MAX_PRACTICE = 50;

type Row = { id: number; note?: string };

function Revise() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const mistakes = useQuery({ queryKey: ["mistakes"], queryFn: data.listMistakes });
  const bookmarks = useBookmarks();
  const [starting, setStarting] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);

  // One fetch for the text of every question either list shows
  const ids = [
    ...new Set([...(mistakes.data ?? []).map((m) => m.questionId), ...(bookmarks.list.data ?? []).map((b) => b.questionId)]),
  ].sort((a, b) => a - b);
  const questions = useQuery({
    queryKey: ["questions", ids],
    queryFn: () => data.getQuestions(ids),
    enabled: mistakes.isSuccess && bookmarks.list.isSuccess,
    staleTime: 5 * 60_000,
  });
  const byId = new Map((questions.data ?? []).map((q) => [q.id, q]));

  async function practise(kind: string, title: string, questionIds: number[]) {
    setStarting(kind);
    setError(null);
    try {
      const quiz = await data.createPractice(questionIds.slice(0, MAX_PRACTICE), title);
      await queryClient.invalidateQueries({ queryKey: ["quiz", quiz.id] });
      router.push(`/play/?quiz=${quiz.id}`);
    } catch (err) {
      setError(err);
      setStarting(null);
    }
  }

  if (mistakes.isPending || bookmarks.list.isPending) return <Skeleton lines={6} />;

  // Questions an admin deleted since are left out (getQuestions skips unknown ids)
  const known = (rows: Row[]) => (questions.isSuccess ? rows.filter((r) => byId.has(r.id)) : rows);
  const mistakeRows = known(
    (mistakes.data ?? []).map((m) => ({
      id: m.questionId,
      note: `wrong ${m.wrongCount}× · last ${new Date(m.lastWrongAt).toLocaleDateString()}`,
    })),
  );
  const bookmarkRows = known((bookmarks.list.data ?? []).map((b) => ({ id: b.questionId })));

  return (
    <div className="space-y-8">
      <PageTitle eyebrow="Revision">Revise</PageTitle>
      <ErrorNote error={error ?? mistakes.error ?? bookmarks.list.error ?? questions.error ?? bookmarks.error} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Section
          title="Practise my mistakes"
          blurb="Questions you last answered wrong. Get one right and it leaves this list."
          empty="No mistakes to practise. Wrong answers from your quizzes show up here."
          rows={mistakeRows}
          questions={byId}
          loadingText={questions.isPending}
          action={
            <Button
              disabled={mistakeRows.length === 0 || starting !== null}
              onClick={() => practise("mistakes", "My mistakes", mistakeRows.map((r) => r.id))}
            >
              {starting === "mistakes" ? "Starting…" : `Practise ${Math.min(mistakeRows.length, MAX_PRACTICE)}`}
            </Button>
          }
        />
        <Section
          title="Bookmarked"
          blurb="Questions you starred in a quiz or its review."
          empty="Nothing bookmarked yet. Use the Bookmark button on a question while playing or reviewing."
          rows={bookmarkRows}
          questions={byId}
          loadingText={questions.isPending}
          action={
            <Button
              disabled={bookmarkRows.length === 0 || starting !== null}
              onClick={() => practise("bookmarks", "Bookmarked questions", bookmarkRows.map((r) => r.id))}
            >
              {starting === "bookmarks" ? "Starting…" : `Practise ${Math.min(bookmarkRows.length, MAX_PRACTICE)}`}
            </Button>
          }
        />
      </div>
    </div>
  );
}

function Section({
  title,
  blurb,
  empty,
  rows,
  questions,
  loadingText,
  action,
}: {
  title: string;
  blurb: string;
  empty: string;
  rows: Row[];
  questions: Map<number, PlayQuestion>;
  loadingText: boolean;
  action: React.ReactNode;
}) {
  return (
    <Panel className="flex flex-col gap-4">
      <header className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-serif text-xl font-semibold">
            {title} <span className="font-mono text-sm text-ink-muted">({rows.length})</span>
          </h2>
          <p className="text-sm text-ink-muted">{blurb}</p>
        </div>
        {action}
      </header>
      {rows.length === 0 ? (
        <div className="space-y-3 text-sm text-ink-muted">
          <p>{empty}</p>
          <ButtonLink href="/quizzes/" variant="ghost">
            Browse quizzes
          </ButtonLink>
        </div>
      ) : (
        <ol className="divide-y divide-rule border-t border-rule">
          {rows.map((r) => {
            const q = questions.get(r.id);
            return (
              <li key={r.id} className="flex items-start gap-3 py-3">
                <span className="mt-0.5 w-10 shrink-0 font-mono text-xs text-ink-muted">{q?.type ?? "…"}</span>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm">
                    {q ? (
                      <RichText text={questionFirstLine(q.text)} inline />
                    ) : loadingText ? (
                      "Loading…"
                    ) : (
                      `Question ${r.id}`
                    )}
                  </p>
                  {r.note && <p className="mt-0.5 font-mono text-xs text-wrong">{r.note}</p>}
                </div>
                <BookmarkButton questionId={r.id} className="shrink-0" />
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
}

export default function RevisePage() {
  return (
    <RequireAuth>
      <Revise />
    </RequireAuth>
  );
}
