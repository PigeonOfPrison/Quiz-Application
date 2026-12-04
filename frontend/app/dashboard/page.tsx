"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { RequireAuth } from "@/components/RequireAuth";
import { ButtonLink, ErrorNote, PageTitle, Panel, Skeleton } from "@/components/ui";
import { ActivityGrid } from "@/features/dashboard/ActivityGrid";
import { byCategory, summarize } from "@/features/dashboard/stats";
import { data } from "@/lib/data";
import { formatScore } from "@/lib/format";

function Dashboard() {
  const attempts = useQuery({ queryKey: ["attempts"], queryFn: data.listAttempts });

  if (attempts.isPending) return <Skeleton lines={6} />;
  if (attempts.error) return <ErrorNote error={attempts.error} />;

  const list = attempts.data;
  const s = summarize(list);
  const categories = byCategory(list);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageTitle eyebrow="Your progress">Dashboard</PageTitle>
        <ButtonLink href="/quizzes/" className="mb-6">
          Practise now
        </ButtonLink>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          ["Quizzes taken", s.quizzes],
          ["Questions answered", s.answered],
          ["Overall accuracy", s.accuracy === null ? "—" : `${s.accuracy}%`],
          ["Current streak", `${s.streak} day${s.streak === 1 ? "" : "s"}`],
        ].map(([label, value]) => (
          <Panel key={label}>
            <p className="text-sm text-ink-muted">{label}</p>
            <p className="mt-1 font-mono text-3xl">{value}</p>
          </Panel>
        ))}
      </div>

      <Panel>
        <h2 className="mb-4 font-serif text-xl font-semibold">Activity</h2>
        <ActivityGrid attempts={list} />
      </Panel>

      <div className="grid gap-6 lg:grid-cols-5">
        <Panel className="lg:col-span-2">
          <h2 className="mb-1 font-serif text-xl font-semibold">Accuracy by category</h2>
          <p className="mb-4 text-sm text-ink-muted">Weakest first.</p>
          {categories.length === 0 && <p className="text-sm text-ink-muted">Take a quiz to see this.</p>}
          <ul className="space-y-3">
            {categories.map((c) => (
              <li key={c.category}>
                <div className="flex justify-between text-sm">
                  <span>{c.category}</span>
                  <span className="font-mono text-ink-muted">
                    {c.pct}% · {c.total} Q
                  </span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-rule">
                  <div
                    className={`h-2 rounded-full ${c.pct < 50 ? "bg-wrong" : "bg-correct"}`}
                    style={{ width: `${c.pct}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel className="lg:col-span-3">
          <h2 className="mb-4 font-serif text-xl font-semibold">Recent attempts</h2>
          {list.length === 0 && (
            <p className="text-sm text-ink-muted">
              Nothing yet. <Link className="link" href="/quizzes/">Pick a quiz</Link>.
            </p>
          )}
          <ul className="divide-y divide-rule">
            {list.slice(0, 8).map((a) => {
              const pct = a.total ? Math.round((a.score / a.total) * 100) : 0;
              return (
                <li key={a.id} className="flex items-center gap-4 py-2.5 text-sm">
                  <Link href={`/play/?quiz=${a.quizId}`} className="interactive min-w-0 flex-1 truncate hover:text-accent">
                    {a.quizTitle ?? `Quiz #${a.quizId}`}
                  </Link>
                  {a.category && <span className="hidden text-ink-muted sm:inline">{a.category}</span>}
                  <span
                    className={`w-20 text-right font-mono ${pct < 50 ? "text-wrong" : "text-correct"}`}
                    title={a.negativeMarking ? `${a.correct} correct, ${a.wrong} wrong (−1/3 each)` : undefined}
                  >
                    {formatScore(a.score)}/{a.total}
                    {a.negativeMarking && <span className="sr-only"> with negative marking</span>}
                  </span>
                  <span className="w-6 font-mono text-xs text-ink-muted" aria-hidden="true">
                    {a.negativeMarking ? "−⅓" : ""}
                  </span>
                  <span className="w-24 text-right font-mono text-xs text-ink-muted">
                    {new Date(a.submittedAt).toLocaleDateString()}
                  </span>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <RequireAuth>
      <Dashboard />
    </RequireAuth>
  );
}
