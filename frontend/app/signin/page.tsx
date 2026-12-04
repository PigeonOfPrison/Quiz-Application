"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Button, ErrorNote, Field, PageTitle, Panel } from "@/components/ui";
import { data, type OAuthProvider } from "@/lib/data";
import { writeSession } from "@/lib/session";
import { switchDataMode, useDataMode } from "@/lib/useDataMode";

function SignInForm() {
  const router = useRouter();
  const next = useSearchParams().get("next") || "/";
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [form, setForm] = useState({ username: "", password: "", email: "" });
  const [busy, setBusy] = useState(false);
  const dataMode = useDataMode();
  const [error, setError] = useState<unknown>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === "signup") await data.signUp(form.username, form.password, form.email);
      writeSession(await data.signIn(form.username, form.password));
      router.replace(next);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function oauth(provider: OAuthProvider) {
    setError(null);
    try {
      // Remember where to go after the provider sends the user back to /auth/callback
      try {
        sessionStorage.setItem("qp.next", next);
      } catch {}
      window.location.href = await data.oauthUrl(provider);
    } catch (err) {
      setError(err);
    }
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="mx-auto max-w-sm">
      <PageTitle eyebrow={mode === "signin" ? "Welcome back" : "New here"}>
        {mode === "signin" ? "Sign in" : "Create an account"}
      </PageTitle>
      <Panel>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="ghost" type="button" onClick={() => oauth("google")}>
            Google
          </Button>
          <Button variant="ghost" type="button" onClick={() => oauth("github")}>
            GitHub
          </Button>
        </div>
        <p className="my-4 text-center font-mono text-xs uppercase tracking-widest text-ink-muted">or</p>
        <form onSubmit={submit} className="space-y-3">
          <Field label="Username" autoComplete="username" required value={form.username} onChange={set("username")} />
          {mode === "signup" && (
            <Field label="Email" type="email" autoComplete="email" required value={form.email} onChange={set("email")} />
          )}
          <Field
            label="Password"
            type="password"
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            required
            value={form.password}
            onChange={set("password")}
          />
          <ErrorNote error={error} />
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
          </Button>
        </form>
      </Panel>
      <p className="mt-4 text-center text-sm text-ink-muted">
        {mode === "signin" ? "No account yet? " : "Already registered? "}
        <button
          className="link text-ink"
          onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
            setError(null);
          }}
        >
          {mode === "signin" ? "Create one" : "Sign in"}
        </button>
      </p>
      {dataMode === "demo" ? (
        <p className="mt-6 rounded-token border border-review px-3 py-2 text-sm text-ink-muted">
          <strong className="text-review">Demo mode.</strong> Any username and password work, and every demo
          account can open the admin screen. Your data stays in this browser; nothing is sent anywhere.
        </p>
      ) : (
        <p className="mt-6 text-center text-sm text-ink-muted">
          Just looking?{" "}
          <button className="link text-ink" onClick={() => switchDataMode("demo")}>
            Try the demo with sample data
          </button>
        </p>
      )}
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense>
      <SignInForm />
    </Suspense>
  );
}
