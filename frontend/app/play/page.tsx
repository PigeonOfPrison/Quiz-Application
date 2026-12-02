"use client";

import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { RequireAuth } from "@/components/RequireAuth";
import { ButtonLink, ErrorNote, Skeleton } from "@/components/ui";
import { Player } from "@/features/player/Player";
import { data } from "@/lib/data";

// Quiz ids only exist at run time, so the id is a query param (/play/?quiz=12)
// rather than a dynamic route, which a static export can't pre-render.
function PlayQuiz() {
  const id = Number(useSearchParams().get("quiz"));
  const quiz = useQuery({
    queryKey: ["quiz", id],
    queryFn: () => data.getQuiz(id),
    enabled: Number.isInteger(id) && id > 0,
    staleTime: Infinity,
  });

  if (!Number.isInteger(id) || id <= 0) return <Missing />;
  if (quiz.isPending) return <Skeleton lines={6} />;
  if (quiz.error) return <ErrorNote error={quiz.error} />;
  if (quiz.data.questions.length === 0) return <Missing />;
  return <Player quiz={quiz.data} />;
}

function Missing() {
  return (
    <div className="space-y-4">
      <p className="text-ink-muted">This quiz doesn&apos;t exist or has no questions.</p>
      <ButtonLink href="/quizzes/" variant="ghost">
        Back to quizzes
      </ButtonLink>
    </div>
  );
}

export default function PlayPage() {
  return (
    <RequireAuth>
      <Suspense fallback={<Skeleton />}>
        <PlayQuiz />
      </Suspense>
    </RequireAuth>
  );
}
