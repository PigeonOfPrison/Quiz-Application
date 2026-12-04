"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { RequireAuth } from "@/components/RequireAuth";
import { Button, ErrorNote, Field, PageTitle, Panel } from "@/components/ui";
import { data } from "@/lib/data";

function CreateQuiz() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const categories = useQuery({ queryKey: ["categories"], queryFn: data.listCategories });
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [numQ, setNumQ] = useState(10);
  // Empty = untimed
  const [duration, setDuration] = useState("");
  const [negativeMarking, setNegativeMarking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const available = categories.data?.find((c) => c.category === category)?.count;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const quiz = await data.createQuiz({
        title,
        category,
        numQ,
        durationMinutes: duration === "" ? null : Number(duration),
        negativeMarking,
      });
      await queryClient.invalidateQueries({ queryKey: ["quizzes"] });
      router.push(`/play/?quiz=${quiz.id}`);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <PageTitle eyebrow="Question bank">Create a quiz</PageTitle>
      <Panel>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Title" required value={title} onChange={(e) => setTitle(e.target.value)} />

          <label className="block text-sm">
            <span className="mb-1 block text-ink-muted">Category</span>
            <select
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-token border border-rule bg-paper px-3 py-2 text-ink"
            >
              <option value="" disabled>
                {categories.isPending ? "Loading…" : "Choose a category"}
              </option>
              {categories.data?.map((c) => (
                <option key={c.category} value={c.category}>
                  {c.category} ({c.count})
                </option>
              ))}
            </select>
          </label>

          <Field
            label={`Number of questions${available ? ` (up to ${available})` : ""}`}
            type="number"
            min={1}
            max={available ?? 50}
            required
            value={numQ}
            onChange={(e) => setNumQ(Number(e.target.value))}
          />

          <Field
            label="Time limit in minutes (leave empty for untimed)"
            type="number"
            inputMode="numeric"
            min={1}
            max={600}
            step={1}
            placeholder="Untimed"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
          />

          <label className="interactive flex cursor-pointer items-start gap-3 rounded-token border border-rule px-3 py-2 text-sm hover:border-ink-muted hover:bg-ink/5">
            <input
              type="checkbox"
              checked={negativeMarking}
              onChange={(e) => setNegativeMarking(e.target.checked)}
              className="mt-0.5 h-4 w-4 cursor-pointer accent-accent"
            />
            <span>
              Negative marking
              <span className="block text-ink-muted">A wrong answer costs ⅓ mark; a skipped one costs nothing.</span>
            </span>
          </label>

          <ErrorNote error={error ?? categories.error} />
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? "Creating…" : "Create and start"}
          </Button>
        </form>
      </Panel>
    </div>
  );
}

export default function CreatePage() {
  return (
    <RequireAuth>
      <CreateQuiz />
    </RequireAuth>
  );
}
