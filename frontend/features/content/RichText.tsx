"use client";

import { lazy, Suspense } from "react";

// Question text, options and explanations are Markdown with $inline$ / $$display$$
// maths (KaTeX) and fenced code (Shiki). The renderer is a separate chunk that is
// fetched only when a text actually uses Markdown, so plain questions (and every
// page but play and result) never load it. Until it arrives the text shows as is.
const MarkdownView = lazy(() => import("./MarkdownView"));

// Anything that could be Markdown: emphasis, code, maths, escapes, headings,
// quotes, tables, links, or a line starting a list.
const MARKDOWN = /[`*_$\\#>|~[\]]|^\s*([-+]|\d+\.)\s/m;

export type RichTextProps = {
  text: string;
  /** Inside a button or a line of text: no paragraphs, no block margins. */
  inline?: boolean;
  /** Show the text as is (quick-trivia text is not Markdown and may contain "$"). */
  plain?: boolean;
  className?: string;
};

export function RichText({ text, inline = false, plain = false, className = "" }: RichTextProps) {
  const fallback = <PlainText text={text} inline={inline} className={className} />;
  if (plain || !MARKDOWN.test(text)) return fallback;
  return (
    <Suspense fallback={fallback}>
      <MarkdownView text={text} inline={inline} className={className} fallback={fallback} />
    </Suspense>
  );
}

function PlainText({ text, inline, className }: { text: string; inline: boolean; className: string }) {
  return inline ? (
    <span className={className}>{text}</span>
  ) : (
    <div className={`whitespace-pre-line ${className}`}>{text}</div>
  );
}
