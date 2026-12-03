"use client";

import { useQuery } from "@tanstack/react-query";
import { RequireAuth } from "@/components/RequireAuth";
import { ButtonLink, ErrorNote, PageTitle, Skeleton } from "@/components/ui";
import { Player } from "@/features/player/Player";
import { data } from "@/lib/data";

// Quick trivia: 10 Open Trivia DB questions, scored in the browser, never saved as an attempt.
function QuickTrivia() {
  const round = useQuery({
    queryKey: ["trivia"],
    queryFn: data.quickTrivia,
    // A fresh round on every visit
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  if (round.isPending) return <Skeleton lines={6} />;
  if (round.error) return <ErrorNote error={round.error} />;
  if (round.data.questions.length === 0)
    return (
      <div className="space-y-4">
        <p className="text-ink-muted">Open Trivia DB sent no questions. Try again in a few seconds.</p>
        <ButtonLink href="/" variant="ghost">
          Back home
        </ButtonLink>
      </div>
    );
  return (
    <>
      <PageTitle eyebrow="Open Trivia DB · not saved">Quick trivia</PageTitle>
      <Player quiz={round.data} practice />
    </>
  );
}

export default function TriviaPage() {
  return (
    <RequireAuth>
      <QuickTrivia />
    </RequireAuth>
  );
}
