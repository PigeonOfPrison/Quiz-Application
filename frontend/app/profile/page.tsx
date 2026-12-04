"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { RequireAuth } from "@/components/RequireAuth";
import { initials } from "@/components/SiteHeader";
import { ThemeGallery } from "@/components/ThemeControls";
import { Button, ErrorNote, Field, PageTitle, Panel, Skeleton } from "@/components/ui";
import { byCategory, summarize } from "@/features/dashboard/stats";
import { data, demoOnly, resetDemoData } from "@/lib/data";
import type { Profile, ProfileInput } from "@/lib/schemas";
import { signOut as endSession, writeSession } from "@/lib/session";
import { switchDataMode, useDataMode } from "@/lib/useDataMode";
import { useSession } from "@/lib/useSession";

const EXAMS = ["GATE CSE", "GATE DA", "GATE ECE", "GATE EE", "GATE ME", "Campus placements", "Other"];

type Form = Record<keyof ProfileInput, string>;

const toForm = (p: Profile): Form => ({
  fullName: p.fullName ?? "",
  college: p.college ?? "",
  branch: p.branch ?? "",
  graduationYear: p.graduationYear?.toString() ?? "",
  age: p.age?.toString() ?? "",
  targetExam: p.targetExam ?? "",
  targetYear: p.targetYear?.toString() ?? "",
  bio: p.bio ?? "",
});

const num = (s: string) => (s.trim() === "" ? null : Number(s));

const toInput = (f: Form): ProfileInput => ({
  fullName: f.fullName,
  college: f.college,
  branch: f.branch,
  graduationYear: num(f.graduationYear),
  age: num(f.age),
  targetExam: f.targetExam,
  targetYear: num(f.targetYear),
  bio: f.bio,
});

function ProfileView() {
  const { session } = useSession();
  const mode = useDataMode();
  const queryClient = useQueryClient();
  const router = useRouter();
  const profile = useQuery({ queryKey: ["profile"], queryFn: data.getProfile });
  const attempts = useQuery({ queryKey: ["attempts"], queryFn: data.listAttempts });

  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (profile.data && !form) setForm(toForm(profile.data));
  }, [profile.data, form]);

  if (profile.isPending || !form) return profile.error ? <ErrorNote error={profile.error} /> : <Skeleton lines={8} />;

  const p = profile.data!;
  const s = summarize(attempts.data ?? []);
  const strongest = byCategory(attempts.data ?? []).at(-1);
  const name = p.fullName || p.username || session?.username || "You";
  const dirty = JSON.stringify(toForm(p)) !== JSON.stringify(form);

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm((f) => ({ ...f!, [k]: e.target.value }));
    setSaved(false);
  };

  function signOut() {
    endSession();
    // Drop every cached response so the next person on this browser never sees this user's data
    queryClient.clear();
    router.push("/signin/");
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const updated = await data.updateProfile(toInput(form!));
      queryClient.setQueryData(["profile"], updated);
      setForm(toForm(updated));
      setSaved(true);
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageTitle eyebrow="Account">Profile</PageTitle>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Identity + stats */}
        <div className="space-y-6">
          <Panel>
            <div className="flex items-center gap-4">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-accent font-serif text-2xl font-semibold text-accent-ink">
                {initials(name)}
              </span>
              <div className="min-w-0">
                <p className="truncate font-serif text-xl font-semibold">{name}</p>
                <p className="truncate font-mono text-sm text-ink-muted">@{p.username ?? session?.username}</p>
                {p.email && <p className="truncate text-sm text-ink-muted">{p.email}</p>}
              </div>
            </div>
            <div className="mt-5 border-t border-rule pt-4">
              <Button variant="ghost" className="w-full" onClick={signOut}>
                Sign out
              </Button>
            </div>
          </Panel>

          {mode === "demo" && <DemoPanel />}

          <Panel>
            <h2 className="mb-4 font-serif text-lg font-semibold">Practice so far</h2>
            <dl className="grid grid-cols-2 gap-4">
              {[
                ["Quizzes attempted", s.quizzes],
                ["Questions answered", s.answered],
                ["Accuracy", s.accuracy === null ? "—" : `${s.accuracy}%`],
                ["Active days", s.activeDays],
                ["Current streak", `${s.streak}d`],
                ["Strongest", strongest?.category ?? "—"],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-ink-muted">{label}</dt>
                  <dd className="mt-0.5 truncate font-mono text-lg">{value}</dd>
                </div>
              ))}
            </dl>
            <Link href="/dashboard/" className="link mt-4 inline-block text-sm">
              Full dashboard →
            </Link>
          </Panel>
        </div>

        {/* Editable details */}
        <Panel className="lg:col-span-2">
          <h2 className="mb-1 font-serif text-lg font-semibold">About you</h2>
          <p className="mb-5 text-sm text-ink-muted">Optional. Used to tailor practice; never shown to other users.</p>
          <form onSubmit={save} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" maxLength={100} value={form.fullName} onChange={set("fullName")} />
              <Field label="Age" type="number" min={10} max={100} value={form.age} onChange={set("age")} />
              <Field label="College" maxLength={150} value={form.college} onChange={set("college")} />
              <Field label="Branch" maxLength={100} placeholder="e.g. Computer Science" value={form.branch} onChange={set("branch")} />
              <Field
                label="Graduation year"
                type="number"
                min={1950}
                max={2100}
                value={form.graduationYear}
                onChange={set("graduationYear")}
              />
              <label className="block text-sm">
                <span className="mb-1 block text-ink-muted">Preparing for</span>
                <select
                  value={form.targetExam}
                  onChange={set("targetExam")}
                  className="w-full rounded-token border border-rule bg-paper px-3 py-2 text-ink"
                >
                  <option value="">Not set</option>
                  {EXAMS.map((e) => (
                    <option key={e} value={e}>
                      {e}
                    </option>
                  ))}
                  {form.targetExam && !EXAMS.includes(form.targetExam) && (
                    <option value={form.targetExam}>{form.targetExam}</option>
                  )}
                </select>
              </label>
              <Field
                label="Target year"
                type="number"
                min={2000}
                max={2100}
                value={form.targetYear}
                onChange={set("targetYear")}
              />
            </div>
            <label className="block text-sm">
              <span className="mb-1 block text-ink-muted">Bio</span>
              <textarea
                rows={3}
                maxLength={500}
                value={form.bio}
                onChange={set("bio")}
                className="w-full rounded-token border border-rule bg-paper px-3 py-2 text-ink outline-none focus:border-accent"
              />
            </label>
            <ErrorNote error={error} />
            <div className="flex items-center gap-3">
              <Button type="submit" disabled={saving || !dirty}>
                {saving ? "Saving…" : "Save changes"}
              </Button>
              {saved && !dirty && <span className="text-sm text-correct">Saved</span>}
            </div>
          </form>
        </Panel>
      </div>

      <Panel>
        <h2 className="mb-1 font-serif text-lg font-semibold">Appearance</h2>
        <p className="mb-4 text-sm text-ink-muted">Saved in this browser. The sun/moon button in the header flips light and dark.</p>
        <div>
          <ThemeGallery />
        </div>
      </Panel>
    </div>
  );
}

/** Demo mode only: what it is, and how to start over or leave it. */
function DemoPanel() {
  const [confirming, setConfirming] = useState(false);
  return (
    <Panel id="demo" className="space-y-3">
      <h2 className="font-serif text-lg font-semibold">Demo mode</h2>
      <p className="text-sm text-ink-muted">
        You&apos;re using sample data that lives only in this browser. Quizzes, attempts, bookmarks and admin edits
        are all kept here and never sent anywhere.
      </p>
      {confirming ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-wrong">Erase every demo account and change?</span>
          <Button
            variant="danger"
            className="px-3 py-1.5"
            onClick={() => {
              resetDemoData();
              writeSession(null);
              window.location.assign("/signin/");
            }}
          >
            Yes, reset
          </Button>
          <Button variant="ghost" className="px-3 py-1.5" onClick={() => setConfirming(false)}>
            Keep
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={() => setConfirming(true)}>
            Reset demo data
          </Button>
          {!demoOnly && (
            <Button variant="ghost" onClick={() => switchDataMode("spring")}>
              Use the real backend
            </Button>
          )}
        </div>
      )}
    </Panel>
  );
}

export default function ProfilePage() {
  return (
    <RequireAuth>
      <ProfileView />
    </RequireAuth>
  );
}
