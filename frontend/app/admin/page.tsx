"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { RequireAuth } from "@/components/RequireAuth";
import { Button, ErrorNote, PageTitle, Panel, Skeleton } from "@/components/ui";
import { ImportPanel } from "@/features/admin/ImportPanel";
import { QuestionEditor } from "@/features/admin/QuestionEditor";
import { data, type QuestionInput } from "@/lib/data";
import type { AdminQuestion } from "@/lib/schemas";
import { isAdmin } from "@/lib/session";
import { useSession } from "@/lib/useSession";

const PAGE_SIZE = 20;

/** First line of the question as plain text, for the table. */
function preview(markdown: string) {
  const line = markdown.split("\n").find((l) => l.trim() && !l.startsWith("```")) ?? markdown;
  return line.replace(/[*_`#>$]/g, "").trim();
}

function Admin() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [text, setText] = useState("");
  // undefined = closed, null = new question
  const [editing, setEditing] = useState<AdminQuestion | null | undefined>(undefined);
  const [importing, setImporting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<unknown>(null);

  // Search as you type, a moment after the last key
  useEffect(() => {
    const t = setTimeout(() => {
      setText(search.trim());
      setPage(0);
    }, 250);
    return () => clearTimeout(t);
  }, [search]);

  const categories = useQuery({ queryKey: ["categories"], queryFn: data.listCategories });
  const questions = useQuery({
    queryKey: ["admin-questions", page, category, text],
    queryFn: () => data.listQuestions({ page, size: PAGE_SIZE, category, text }),
    placeholderData: keepPreviousData,
  });

  const total = questions.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  async function refresh(message: string) {
    setNotice(message);
    setActionError(null);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-questions"] }),
      queryClient.invalidateQueries({ queryKey: ["categories"] }),
    ]);
  }

  async function save(input: QuestionInput) {
    if (editing) {
      await data.updateQuestion(editing.id, input);
      setEditing(undefined);
      await refresh(`Saved question ${editing.id}.`);
    } else {
      await data.createQuestion(input);
      setEditing(undefined);
      await refresh("Question added.");
    }
  }

  async function remove(id: number) {
    try {
      await data.deleteQuestion(id);
      setConfirmDelete(null);
      await refresh(`Deleted question ${id}.`);
    } catch (err) {
      setActionError(err);
    }
  }

  return (
    <div>
      <PageTitle eyebrow="Admin">Question bank</PageTitle>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="block min-w-56 flex-1 text-sm">
          <span className="mb-1 block text-ink-muted">Search question text</span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="e.g. integral"
            className="w-full rounded-token border border-rule bg-paper px-3 py-2 text-ink outline-none focus:border-accent"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-ink-muted">Category</span>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(0);
            }}
            className="rounded-token border border-rule bg-paper px-3 py-2 text-ink"
          >
            <option value="">All categories</option>
            {categories.data?.map((c) => (
              <option key={c.category} value={c.category}>
                {c.category} ({c.count})
              </option>
            ))}
          </select>
        </label>
        <Button variant="ghost" onClick={() => setImporting(true)}>
          Import
        </Button>
        <Button onClick={() => setEditing(null)}>New question</Button>
      </div>

      {notice && (
        <p role="status" className="mb-4 rounded-token border border-correct px-3 py-2 text-sm text-correct">
          {notice}
        </p>
      )}
      <div className="mb-4 empty:hidden">
        <ErrorNote error={actionError ?? questions.error ?? categories.error} />
      </div>

      <Panel className="overflow-x-auto p-0">
        {questions.isPending ? (
          <div className="p-5">
            <Skeleton lines={6} />
          </div>
        ) : (
          <table className="w-full min-w-[44rem] text-sm">
            <thead>
              <tr className="border-b border-rule text-left font-mono text-xs uppercase tracking-widest text-ink-muted">
                <th className="px-4 py-2 font-normal">Id</th>
                <th className="px-4 py-2 font-normal">Question</th>
                <th className="px-4 py-2 font-normal">Type</th>
                <th className="px-4 py-2 font-normal">Category</th>
                <th className="px-4 py-2 font-normal">Difficulty</th>
                <th className="px-4 py-2 font-normal">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {questions.data?.items.map((q) => (
                <tr key={q.id} className="border-b border-rule last:border-0 hover:bg-ink/5">
                  <td className="px-4 py-2 font-mono text-ink-muted">{q.id}</td>
                  <td className="max-w-md px-4 py-2">
                    <span className="line-clamp-2">{preview(q.questionTitle)}</span>
                  </td>
                  <td className="px-4 py-2 font-mono">{q.type}</td>
                  <td className="px-4 py-2 whitespace-nowrap">{q.category ?? <span className="text-ink-muted">none</span>}</td>
                  <td className="px-4 py-2">{q.difficulty}</td>
                  <td className="px-4 py-2 text-right whitespace-nowrap">
                    {confirmDelete === q.id ? (
                      <span className="inline-flex items-center gap-2">
                        <span className="text-wrong">Delete?</span>
                        <Button variant="danger" className="px-2 py-1" onClick={() => remove(q.id)}>
                          Yes, delete
                        </Button>
                        <Button variant="ghost" className="px-2 py-1" onClick={() => setConfirmDelete(null)}>
                          Keep
                        </Button>
                      </span>
                    ) : (
                      <span className="inline-flex gap-2">
                        <Button variant="ghost" className="px-2 py-1" onClick={() => setEditing(q)}>
                          Edit
                        </Button>
                        <Button variant="ghost" className="px-2 py-1" onClick={() => setConfirmDelete(q.id)}>
                          Delete
                        </Button>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {questions.data?.items.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-ink-muted">
                    No questions match.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </Panel>

      <nav aria-label="Pages" className="mt-4 flex items-center gap-3 text-sm">
        <span className="text-ink-muted">
          {total} question{total === 1 ? "" : "s"} · page {page + 1} of {pages}
        </span>
        <Button variant="ghost" className="ml-auto" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
          Previous
        </Button>
        <Button variant="ghost" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}>
          Next
        </Button>
      </nav>

      {editing !== undefined && (
        <QuestionEditor
          question={editing}
          defaultCategory={category}
          categories={categories.data?.map((c) => c.category) ?? []}
          onSave={save}
          onClose={() => setEditing(undefined)}
        />
      )}
      {importing && (
        <ImportPanel
          onClose={() => setImporting(false)}
          onDone={(created) => {
            setImporting(false);
            setPage(0);
            void refresh(`Imported ${created} questions.`);
          }}
        />
      )}
    </div>
  );
}

function AdminGate() {
  const { session } = useSession();
  if (!isAdmin(session)) {
    return (
      <div className="mx-auto max-w-md">
        <PageTitle eyebrow="Admin">Admin access needed</PageTitle>
        <Panel className="space-y-2 text-sm text-ink-muted">
          <p>This page manages the question bank and is open to admins only.</p>
          <p>
            An admin grants the role in the database; then sign out and in again so your token carries it.
          </p>
        </Panel>
      </div>
    );
  }
  return <Admin />;
}

export default function AdminPage() {
  return (
    <RequireAuth>
      <AdminGate />
    </RequireAuth>
  );
}
