"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink, ErrorNote, Panel } from "@/components/ui";
import { data } from "@/lib/data";
import { useSession } from "@/lib/useSession";

export default function HomePage() {
  const { session } = useSession();
  const router = useRouter();
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  async function playRandom() {
    if (!session) return router.push("/signin/?next=/");
    setBusy(true);
    setError(null);
    try {
      const quiz = await data.randomQuiz();
      router.push(`/play/?quiz=${quiz.id}`);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-10">
      <section className="max-w-2xl pt-6">
        <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">Practice, then review</p>
        <h1 className="mt-2 font-serif text-4xl leading-tight font-semibold sm:text-5xl">
          Sit the paper. <span className="text-mark">Mark</span> the mistakes. Do better next time.
        </h1>
        <p className="mt-4 text-ink-muted">
          Timed quizzes with a question palette, keyboard answers and a full review of every question once you
          submit.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href="/quizzes/">Browse quizzes</ButtonLink>
          <Button variant="ghost" onClick={playRandom} disabled={busy}>
            {busy ? "Finding one…" : "Random quiz"}
          </Button>
          <ButtonLink href="/trivia/" variant="ghost">
            Quick trivia
          </ButtonLink>
        </div>
        <div className="mt-4 max-w-md">
          <ErrorNote error={error} />
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["01", "Answer with 1–4", "Arrow keys move between questions; M marks one for review."],
          ["02", "Review every answer", "See what you picked, the right answer and a hint."],
          ["03", "Track your streak", "Your dashboard shows activity and accuracy by category."],
        ].map(([n, title, body]) => (
          <Panel key={n}>
            <p className="font-mono text-sm text-mark">{n}</p>
            <h2 className="mt-1 font-serif text-xl font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-ink-muted">{body}</p>
          </Panel>
        ))}
      </div>
    </div>
  );
}
