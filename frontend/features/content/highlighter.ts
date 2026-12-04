import { createCssVariablesTheme, createHighlighterCore, type HighlighterCore } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";

/**
 * One Shiki highlighter for the whole app, created on first use. It knows only the
 * languages GATE questions use (anything else shows unhighlighted) and the
 * css-variables theme, whose --shiki-* colours globals.css maps onto the theme
 * tokens, so code follows the 14 themes. The JS regex engine avoids a WASM download.
 */
export const LANGUAGES = ["c", "cpp", "java", "python", "javascript", "typescript", "sql", "bash"];

export const THEME = createCssVariablesTheme({ name: "tokens", variablePrefix: "--shiki-", fontStyle: true });

let highlighter: Promise<HighlighterCore> | null = null;

export function getHighlighter(): Promise<HighlighterCore> {
  highlighter ??= createHighlighterCore({
    themes: [THEME],
    langs: [
      import("shiki/langs/c.mjs"),
      import("shiki/langs/cpp.mjs"),
      import("shiki/langs/java.mjs"),
      import("shiki/langs/python.mjs"),
      import("shiki/langs/javascript.mjs"),
      import("shiki/langs/typescript.mjs"),
      import("shiki/langs/sql.mjs"),
      import("shiki/langs/bash.mjs"),
    ],
    engine: createJavaScriptRegexEngine(),
  });
  return highlighter;
}
