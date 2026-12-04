"use client";

import "katex/dist/katex.min.css";
import rehypeShikiFromHighlighter from "@shikijs/rehype/core";
import { use, type ReactNode } from "react";
import { MarkdownHooks, type Components } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { getHighlighter, THEME } from "./highlighter";

// Loaded only through RichText (React.lazy). Raw HTML in the Markdown is not
// rendered (react-markdown's default), so question text can't inject markup.

const blockComponents: Components = {
  a: ({ href, title, children }) => (
    <a href={href} title={title} className="link" target="_blank" rel="noreferrer">
      {children}
    </a>
  ),
};

// Inline (options, one-line answers): paragraphs become spans so the text can sit in a button
const inlineComponents: Components = {
  ...blockComponents,
  p: ({ children }) => <span>{children}</span>,
};

export default function MarkdownView({
  text,
  inline,
  className,
  fallback,
}: {
  text: string;
  inline: boolean;
  className: string;
  fallback: ReactNode;
}) {
  // Suspends (RichText's Suspense shows the plain text) until the highlighter is ready
  const highlighter = use(getHighlighter());
  const Wrapper = inline ? "span" : "div";
  return (
    <Wrapper className={`rich ${inline ? "rich-inline" : ""} ${className}`}>
      <MarkdownHooks
        // GFM for tables, strikethrough and task lists. singleTilde off: "~5" in a
        // question means "about 5", not the start of a strikethrough.
        remarkPlugins={[[remarkGfm, { singleTilde: false }], remarkMath]}
        rehypePlugins={[
          [rehypeKatex, { throwOnError: false, strict: "ignore" }],
          [rehypeShikiFromHighlighter, highlighter, { theme: THEME.name, fallbackLanguage: "text" }],
        ]}
        components={inline ? inlineComponents : blockComponents}
        fallback={fallback}
      >
        {text}
      </MarkdownHooks>
    </Wrapper>
  );
}
