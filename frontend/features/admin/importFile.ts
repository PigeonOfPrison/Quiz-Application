import type { QuestionInput } from "@/lib/data";

/**
 * Reads an import file into questions for POST /question/import. The server
 * validates everything (a dry run first), so this only reshapes:
 * - JSON: an array of questions, as GET /question/all returns them (id and answer are ignored).
 * - CSV: a header row naming the fields below, one question per row. Quoted fields may
 *   hold commas, quotes ("") and line breaks, so Markdown and code blocks survive.
 */

export const CSV_COLUMNS = [
  "type",
  "category",
  "difficulty",
  "questionTitle",
  "option1",
  "option2",
  "option3",
  "option4",
  "answerOptions",
  "answerMin",
  "answerMax",
  "hint",
  "explanation",
] as const;

export function parseImport(name: string, text: string): QuestionInput[] {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("The file is empty.");
  const looksJson = name.toLowerCase().endsWith(".json") || trimmed.startsWith("[");
  return looksJson ? fromJson(trimmed) : fromCsv(trimmed);
}

function fromJson(text: string): QuestionInput[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    throw new Error(`Not valid JSON: ${(e as Error).message}`);
  }
  if (!Array.isArray(parsed)) throw new Error("The JSON must be an array of questions.");
  return parsed.map((q) => {
    if (!q || typeof q !== "object") return {} as QuestionInput;
    // The server makes these; drop them so an export can be re-imported as new questions
    const rest = { ...(q as Record<string, unknown>) };
    delete rest.id;
    delete rest.answer;
    return rest as QuestionInput;
  });
}

function fromCsv(text: string): QuestionInput[] {
  const rows = parseCsv(text);
  const header = rows.shift()?.map((h) => h.trim()) ?? [];
  const missing = ["questionTitle", "difficulty"].filter((c) => !header.includes(c));
  if (missing.length) throw new Error(`The CSV header has no ${missing.join(" or ")} column.`);
  const unknown = header.filter((h) => h && !(CSV_COLUMNS as readonly string[]).includes(h));
  if (unknown.length) throw new Error(`Unknown CSV column: ${unknown.join(", ")}.`);

  return rows
    .filter((r) => r.some((cell) => cell.trim() !== ""))
    .map((r) => {
      const get = (col: string) => {
        const i = header.indexOf(col);
        const v = i < 0 ? "" : (r[i] ?? "");
        return v.trim() === "" ? null : v;
      };
      const num = (col: string) => {
        const v = get(col);
        return v === null ? null : Number(v);
      };
      return {
        type: (get("type")?.trim().toUpperCase() ?? "MCQ") as QuestionInput["type"],
        category: get("category")?.trim() ?? null,
        difficulty: get("difficulty")?.trim().toLowerCase() as QuestionInput["difficulty"],
        questionTitle: get("questionTitle") ?? "",
        option1: get("option1"),
        option2: get("option2"),
        option3: get("option3"),
        option4: get("option4"),
        answerOptions: get("answerOptions")?.replace(/\s+/g, "") ?? null,
        answerMin: num("answerMin"),
        answerMax: num("answerMax"),
        hint: get("hint"),
        explanation: get("explanation"),
      };
    });
}

/** RFC 4180: comma separated, "quoted" fields with "" for a quote, CRLF or LF rows. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        field += c;
      }
    } else if (c === '"' && field === "") {
      quoted = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += c;
    }
  }
  if (quoted) throw new Error("The CSV has an unclosed quote.");
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}
