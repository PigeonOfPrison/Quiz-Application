"use client";

import { useEffect, useState } from "react";
import { Button, ErrorNote } from "@/components/ui";
import { data, type QuestionInput } from "@/lib/data";
import type { ImportResult } from "@/lib/schemas";
import { CSV_COLUMNS, parseImport } from "./importFile";

type Checked = { name: string; questions: QuestionInput[]; result: ImportResult };

/**
 * Import a JSON or CSV file: parse it here, dry-run it on the server, show what
 * would be added (and every error), then import all of it or nothing.
 */
export function ImportPanel({ onDone, onClose }: { onDone: (created: number) => void; onClose: () => void }) {
  const [checked, setChecked] = useState<Checked | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  async function choose(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    setChecked(null);
    try {
      const questions = parseImport(file.name, await file.text());
      const result = await data.importQuestions(questions, true);
      setChecked({ name: file.name, questions, result });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function runImport() {
    if (!checked) return;
    setBusy(true);
    setError(null);
    try {
      const result = await data.importQuestions(checked.questions, false);
      onDone(result.created);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  const ok = checked && checked.result.errors.length === 0;

  return (
    <div className="fixed inset-0 z-20 flex justify-end">
      <button
        type="button"
        aria-label="Close import"
        onClick={() => !busy && onClose()}
        className="interactive absolute inset-0 cursor-default bg-ink/30"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-title"
        className="relative flex h-full w-full max-w-2xl flex-col border-l border-rule bg-paper shadow-xl"
      >
        <header className="flex items-center gap-3 border-b border-rule px-5 py-3">
          <h2 id="import-title" className="font-serif text-xl font-semibold">
            Import questions
          </h2>
          <Button type="button" variant="ghost" className="ml-auto" onClick={onClose} disabled={busy}>
            Close
          </Button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto p-5 text-sm">
          <div className="space-y-2 text-ink-muted">
            <p>
              <strong className="text-ink">JSON:</strong> an array of questions, the shape the admin list returns. Ids
              are ignored, so every row becomes a new question.
            </p>
            <p>
              <strong className="text-ink">CSV:</strong> a header row with any of these columns, one question per row.
              Quote fields that hold commas or line breaks.
            </p>
            <p className="font-mono text-xs break-words text-ink">{CSV_COLUMNS.join(",")}</p>
            <p>
              <code className="font-mono">answerOptions</code> holds the right option numbers (<code>2</code> or{" "}
              <code>1,3</code>); NAT questions use <code>answerMin</code> and <code>answerMax</code> instead.
            </p>
          </div>

          <label className="interactive flex cursor-pointer flex-col items-center gap-1 rounded-token border border-dashed border-rule px-4 py-6 text-center hover:border-ink-muted hover:bg-ink/5">
            <span className="font-medium">{busy && !checked ? "Checking…" : "Choose a .json or .csv file"}</span>
            <span className="text-xs text-ink-muted">Nothing is saved until you press Import.</span>
            <input
              type="file"
              accept=".json,.csv,application/json,text/csv"
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                void choose(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>

          {checked && <Summary checked={checked} />}
          <ErrorNote error={error} />
        </div>

        <footer className="flex items-center gap-3 border-t border-rule px-5 py-3">
          <p className="min-w-0 flex-1 text-ink-muted">
            {checked ? checked.result.message : "Choose a file to see what would be imported."}
          </p>
          <Button type="button" disabled={!ok || busy} onClick={runImport}>
            {busy && checked ? "Importing…" : ok ? `Import ${checked.result.total}` : "Import"}
          </Button>
        </footer>
      </aside>
    </div>
  );
}

function Summary({ checked }: { checked: Checked }) {
  const { questions, result } = checked;
  const count = (key: (q: QuestionInput) => string) =>
    Object.entries(
      questions.reduce<Record<string, number>>((acc, q) => {
        const k = key(q);
        acc[k] = (acc[k] ?? 0) + 1;
        return acc;
      }, {}),
    ).sort(([a], [b]) => a.localeCompare(b));

  return (
    <section aria-label="Dry-run summary" className="space-y-4">
      <p>
        <span className="font-mono">{checked.name}</span>: {result.total} questions, {result.valid} valid,{" "}
        <span className={result.errors.length ? "text-wrong" : "text-correct"}>{result.errors.length} with errors</span>
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Counts title="By type" rows={count((q) => q.type ?? "MCQ")} />
        <Counts title="By category" rows={count((q) => q.category ?? "(none)")} />
      </div>
      {result.errors.length > 0 && (
        <div>
          <h3 className="mb-2 font-mono text-xs uppercase tracking-widest text-ink-muted">Errors</h3>
          <ul className="space-y-1">
            {result.errors.map((e) => (
              <li key={e.index} className="rounded-token border border-rule px-3 py-2">
                <span className="font-mono text-wrong">#{e.index + 1}</span> {e.message}
                <span className="block truncate text-xs text-ink-muted">
                  {questions[e.index]?.questionTitle || "(no question text)"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Counts({ title, rows }: { title: string; rows: [string, number][] }) {
  return (
    <div>
      <h3 className="mb-2 font-mono text-xs uppercase tracking-widest text-ink-muted">{title}</h3>
      <table className="w-full">
        <tbody>
          {rows.map(([k, n]) => (
            <tr key={k} className="border-b border-rule last:border-0">
              <td className="py-1 pr-2">{k}</td>
              <td className="py-1 text-right font-mono">{n}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
