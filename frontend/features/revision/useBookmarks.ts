"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { data } from "@/lib/data";
import type { Bookmark } from "@/lib/schemas";

const KEY = ["bookmarks"];

/**
 * The signed-in user's bookmarks, with an optimistic toggle: the star flips at
 * once and flips back if the server refuses.
 */
export function useBookmarks() {
  const queryClient = useQueryClient();
  const list = useQuery({ queryKey: KEY, queryFn: data.listBookmarks });
  const ids = new Set((list.data ?? []).map((b) => b.questionId));

  const toggle = useMutation({
    mutationFn: ({ questionId, on }: { questionId: number; on: boolean }) =>
      on ? data.addBookmark(questionId) : data.removeBookmark(questionId),
    onMutate: async ({ questionId, on }) => {
      await queryClient.cancelQueries({ queryKey: KEY });
      const before = queryClient.getQueryData<Bookmark[]>(KEY);
      queryClient.setQueryData<Bookmark[]>(KEY, (old = []) =>
        on
          ? [{ questionId, createdAt: new Date().toISOString() }, ...old.filter((b) => b.questionId !== questionId)]
          : old.filter((b) => b.questionId !== questionId),
      );
      return { before };
    },
    onError: (_err, _vars, ctx) => queryClient.setQueryData(KEY, ctx?.before),
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });

  return {
    list,
    ids,
    isBookmarked: (questionId: number) => ids.has(questionId),
    toggle: (questionId: number) => toggle.mutate({ questionId, on: !ids.has(questionId) }),
    error: toggle.error,
  };
}
