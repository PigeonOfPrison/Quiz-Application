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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const available = categories.data?.find((c) => c.category === category)?.count;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const quiz = await data.createQuiz({ title, category, numQ });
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
