"use client";

import { useBookmarks } from "./useBookmarks";

/** Star toggle that bookmarks one question for revision. Saved questions only: practice rounds have no real ids. */
export function BookmarkButton({ questionId, className = "" }: { questionId: number; className?: string }) {
  const { isBookmarked, toggle } = useBookmarks();
  const on = isBookmarked(questionId);
  return (
    <button
      type="button"
      onClick={() => toggle(questionId)}
      aria-pressed={on}
      title={on ? "Remove bookmark" : "Bookmark for revision"}
      className={`interactive inline-flex items-center gap-1.5 rounded-token border px-2.5 py-1 text-xs ${
        on ? "border-review text-review" : "border-rule text-ink-muted hover:border-ink-muted hover:text-ink"
      } ${className}`}
    >
      <svg aria-hidden="true" viewBox="0 0 20 20" className="h-3.5 w-3.5" fill={on ? "currentColor" : "none"}>
        <path
          d="M10 2.5l2.3 4.7 5.2.8-3.8 3.6.9 5.1L10 14.3l-4.6 2.4.9-5.1L2.5 8l5.2-.8z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
      {on ? "Bookmarked" : "Bookmark"}
    </button>
  );
}
