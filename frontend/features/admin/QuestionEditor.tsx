"use client";

import { useEffect, useState } from "react";
import { Button, ErrorNote, Field } from "@/components/ui";
import { RichText } from "@/features/content/RichText";
import type { QuestionInput } from "@/lib/data";
import type { AdminQuestion, Difficulty, QuestionType } from "@/lib/schemas";

const LETTERS = ["A", "B", "C", "D"];
const TYPES: { id: QuestionType; label: string; note: string }[] = [
  { id: "MCQ", label: "MCQ", note: "one right option" },
  { id: "MSQ", label: "MSQ", note: "one or more, all-or-nothing" },
  { id: "NAT", label: "NAT", note: "a typed number in a range" },
];
const DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard", "insane"];

type Form = {
  type: QuestionType;
  category: string;
  difficulty: Difficulty;
  questionTitle: string;
  options: [string, string, string, string];
  right: number[];
  answerMin: string;
  answerMax: string;
  hint: string;
  explanation: string;
};

function toForm(q: AdminQuestion | null, category: string): Form {
  return {
    type: q?.type ?? "MCQ",
    category: q?.category ?? category,
    difficulty: q?.difficulty ?? "medium",
    questionTitle: q?.questionTitle ?? "",
    options: [q?.option1 ?? "", q?.option2 ?? "", q?.option3 ?? "", q?.option4 ?? ""],
    right: (q?.answerOptions ?? "").split(",").filter(Boolean).map(Number),
    answerMin: q?.answerMin?.toString() ?? "",
    answerMax: q?.answerMax?.toString() ?? "",
    hint: q?.hint ?? "",
    explanation: q?.explanation ?? "",
  };
}

function toInput(f: Form): QuestionInput {
  const nat = f.type === "NAT";
  const blank = (s: string) => (s.trim() === "" ? null : s);
  return {
    type: f.type,
    category: blank(f.category.trim()),
    difficulty: f.difficulty,
    questionTitle: f.questionTitle,
    option1: nat ? null : f.options[0],
    option2: nat ? null : f.options[1],
    option3: nat ? null : f.options[2],
    option4: nat ? null : f.options[3],
    answerOptions: nat ? null : [...f.right].sort().join(",") || null,
    answerMin: nat && f.answerMin !== "" ? Number(f.answerMin) : null,
    answerMax: nat && f.answerMax !== "" ? Number(f.answerMax) : null,
    hint: blank(f.hint),
    explanation: blank(f.explanation),
  };
}

const inputClass =
  "w-full rounded-token border border-rule bg-paper px-3 py-2 text-ink outline-none focus:border-accent";

/**
 * Side drawer to add or edit one question, with a live preview drawn the way the
 * result review shows it. The server normalises and validates on save (400 = the reason).
 */
export function QuestionEditor({
  question,
  defaultCategory,
  categories,
  onSave,
  onClose,
}: {
  /** null = a new question */
  question: AdminQuestion | null;
  defaultCategory: string;
  categories: string[];
  onSave: (input: QuestionInput) => Promise<void>;
  onClose: () => void;
}) {
  const [form, setForm] = useState(() => toForm(question, defaultCategory));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  function setType(type: QuestionType) {
    // MCQ keeps at most one right option
    setForm((f) => ({ ...f, type, right: type === "MCQ" ? f.right.slice(0, 1) : f.right }));
  }

  function toggleRight(n: number) {
    setForm((f) => ({
      ...f,
      right: f.type === "MCQ" ? [n] : f.right.includes(n) ? f.right.filter((r) => r !== n) : [...f.right, n],
    }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (form.type !== "NAT" && form.right.length === 0) {
      setError(new Error(form.type === "MCQ" ? "Mark the right option." : "Mark at least one right option."));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSave(toInput(form));
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  const nat = form.type === "NAT";

  return (
    <div className="fixed inset-0 z-20 flex justify-end">
      <button
        type="button"
        aria-label="Close editor"
        onClick={() => !busy && onClose()}
        className="interactive absolute inset-0 cursor-default bg-ink/30"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="editor-title"
        className="relative flex h-full w-full max-w-5xl flex-col border-l border-rule bg-paper shadow-xl"
      >
        <header className="flex items-center gap-3 border-b border-rule px-5 py-3">
          <h2 id="editor-title" className="font-serif text-xl font-semibold">
            {question ? `Edit question ${question.id}` : "New question"}
          </h2>
          <Button type="button" variant="ghost" className="ml-auto" onClick={onClose} disabled={busy}>
            Close
          </Button>
        </header>

        <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-2 lg:overflow-hidden">
          <form id="question-form" onSubmit={submit} className="space-y-4 p-5 lg:overflow-y-auto">
            <fieldset>
              <legend className="mb-1 text-sm text-ink-muted">Type</legend>
              <div className="grid grid-cols-3 gap-2">
                {TYPES.map((t) => (
                  <label
                    key={t.id}
                    className={`interactive cursor-pointer rounded-token border px-3 py-2 text-sm ${
                      form.type === t.id ? "border-accent bg-accent/10" : "border-rule hover:border-ink-muted hover:bg-ink/5"
                    }`}
                  >
                    <input
                      type="radio"
                      name="type"
                      value={t.id}
                      checked={form.type === t.id}
                      onChange={() => setType(t.id)}
                      className="sr-only"
                    />
                    <span className="font-mono font-semibold">{t.label}</span>
                    <span className="block text-xs text-ink-muted">{t.note}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="grid grid-cols-2 gap-3">
              <Field
                label="Category"
                list="admin-categories"
                maxLength={45}
                value={form.category}
                onChange={(e) => set("category", e.target.value)}
              />
              <datalist id="admin-categories">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              <label className="block text-sm">
                <span className="mb-1 block text-ink-muted">Difficulty</span>
                <select
                  value={form.difficulty}
                  onChange={(e) => set("difficulty", e.target.value as Difficulty)}
                  className={inputClass}
                >
                  {DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block text-sm">
              <span className="mb-1 block text-ink-muted">Question (Markdown, $maths$, ```code```)</span>
              <textarea
                required
                rows={5}
                value={form.questionTitle}
                onChange={(e) => set("questionTitle", e.target.value)}
                className={`${inputClass} font-mono text-xs`}
              />
            </label>

            {nat ? (
              <div className="grid grid-cols-2 gap-3">
                <Field
                  label="Lowest accepted"
                  type="number"
                  step="any"
                  required
                  value={form.answerMin}
                  onChange={(e) => set("answerMin", e.target.value)}
                />
                <Field
                  label="Highest accepted (empty = exact)"
                  type="number"
                  step="any"
                  value={form.answerMax}
                  onChange={(e) => set("answerMax", e.target.value)}
                />
              </div>
            ) : (
              <fieldset className="space-y-2">
                <legend className="mb-1 text-sm text-ink-muted">
                  Options: mark the right {form.type === "MCQ" ? "one" : "ones"}
                </legend>
                {form.options.map((opt, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <label className="interactive mt-2 flex shrink-0 cursor-pointer items-center gap-1 font-mono text-sm">
                      <input
                        type={form.type === "MCQ" ? "radio" : "checkbox"}
                        name="right"
                        checked={form.right.includes(i + 1)}
                        onChange={() => toggleRight(i + 1)}
                        className="h-4 w-4 cursor-pointer accent-accent"
                        aria-label={`Option ${LETTERS[i]} is right`}
                      />
                      {LETTERS[i]}
                    </label>
                    <textarea
                      required
                      rows={1}
                      maxLength={255}
                      value={opt}
                      aria-label={`Option ${LETTERS[i]}`}
                      onChange={(e) => {
                        const options = [...form.options] as Form["options"];
                        options[i] = e.target.value;
                        set("options", options);
                      }}
                      className={`${inputClass} font-mono text-xs`}
                    />
                  </div>
                ))}
              </fieldset>
            )}

            <Field label="Hint (optional)" value={form.hint} onChange={(e) => set("hint", e.target.value)} />

            <label className="block text-sm">
              <span className="mb-1 block text-ink-muted">Explanation (optional, Markdown)</span>
              <textarea
                rows={4}
                value={form.explanation}
                onChange={(e) => set("explanation", e.target.value)}
                className={`${inputClass} font-mono text-xs`}
              />
            </label>
          </form>

          <section aria-label="Preview" className="border-t border-rule bg-surface p-5 lg:overflow-y-auto lg:border-t-0 lg:border-l">
            <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">
              Preview · {form.type} · {form.difficulty}
              {form.category && ` · ${form.category}`}
            </p>
            {form.questionTitle.trim() ? (
              <RichText text={form.questionTitle} className="mt-2 font-serif text-lg" />
            ) : (
              <p className="mt-2 text-sm text-ink-muted">The question text shows here.</p>
            )}
            {nat ? (
              <p className="mt-3 font-mono text-sm">
                <span className="text-ink-muted">Accepted </span>
                <span className="text-correct">
                  {form.answerMin === ""
                    ? "?"
                    : form.answerMax === "" || form.answerMax === form.answerMin
                      ? form.answerMin
                      : `${form.answerMin} to ${form.answerMax}`}
                </span>
              </p>
            ) : (
              <ul className="mt-3 space-y-1 text-sm">
                {form.options.map((opt, i) => {
                  const right = form.right.includes(i + 1);
                  return (
                    <li key={i} className={`flex gap-2 ${right ? "text-correct" : "text-ink-muted"}`}>
                      <span className="shrink-0 font-mono">
                        {right ? "✓" : "·"} {LETTERS[i]}
                      </span>
                      <RichText text={opt || "…"} inline className="min-w-0" />
                    </li>
                  );
                })}
              </ul>
            )}
            {form.hint.trim() && <p className="mt-3 text-sm italic text-ink-muted">Hint: {form.hint}</p>}
            {form.explanation.trim() && (
              <div className="mt-3 rounded-token border border-rule bg-paper px-4 py-3 text-sm">
                <p className="mb-1 font-mono text-xs uppercase tracking-widest text-ink-muted">Explanation</p>
                <RichText text={form.explanation} />
              </div>
            )}
          </section>
        </div>

        <footer className="flex items-center gap-3 border-t border-rule px-5 py-3">
          <div className="min-w-0 flex-1">
            <ErrorNote error={error} />
          </div>
          <Button type="submit" form="question-form" disabled={busy}>
            {busy ? "Saving…" : question ? "Save changes" : "Add question"}
          </Button>
        </footer>
      </aside>
    </div>
  );
}
