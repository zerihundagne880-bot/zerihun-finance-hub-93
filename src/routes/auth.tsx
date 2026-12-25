import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";

import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { sessionQuery } from "@/lib/data";
import { emailRule, passwordRule } from "@/lib/password-reset";
import { cn } from "@/lib/utils";

const DESCRIPTION = "Sign in or create your ZERIHUN AI FINANCE account.";

export const Route = createFileRoute("/auth")({
  validateSearch: z.object({ mode: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Sign in — ZERIHUN AI FINANCE" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Sign in — ZERIHUN AI FINANCE" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const credentials = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  email: emailRule,
  password: passwordRule,
});

function GoogleLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" className="size-[18px]">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function AuthPage() {
  const { mode } = Route.useSearch();
  const signup = mode === "signup";
  const navigate = useNavigate();
  const { data: session } = useQuery(sessionQuery);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Signed-in people, including those returning from Google or a confirmation email, go
  // straight to their dashboard.
  useEffect(() => {
    if (session) void navigate({ to: "/dashboard", replace: true });
  }, [session, navigate]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = (signup ? credentials : credentials.partial({ name: true })).safeParse(
      Object.fromEntries(form),
    );
    setNotice(null);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the form and try again");
      return;
    }
    setError(null);
    setBusy(true);
    const { name, email, password } = parsed.data;
    try {
      if (signup) {
        const { data, error: failure } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth`, data: { name: name ?? "" } },
        });
        if (failure) setError(failure.message);
        else if (data.session) await navigate({ to: "/dashboard", replace: true });
        else setNotice("Almost done: open the link we sent to your email, then sign in here.");
      } else {
        const { error: failure } = await supabase.auth.signInWithPassword({ email, password });
        if (failure) setError(failure.message);
        else await navigate({ to: "/dashboard", replace: true });
      }
    } finally {
      setBusy(false);
    }
  };

  const withProvider = async (provider: "google" | "lovable") => {
    setError(null);
    setNotice(null);
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: `${window.location.origin}/auth`,
    });
    if (result.error) setError("That sign-in did not complete. Please try again.");
    else if (!result.redirected) await navigate({ to: "/dashboard", replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col bg-page-glow">
      <header className="mx-auto grid w-full max-w-md grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-4">
        <Link to="/" className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
          <ArrowLeft className="size-4 shrink-0" /> Back
        </Link>
        <ThemeToggle />
      </header>

      <main className="mx-auto w-full max-w-md flex-1 px-4 pb-10">
        <Logo className="mt-4" />
        <h1 className="mt-6 text-3xl font-bold">{signup ? "Create your account" : "Welcome back"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {signup ? "Start tracking your money in a minute." : "Sign in to see your finances."}
        </p>

        <div className="mt-6 grid grid-cols-2 rounded-xl bg-muted p-1 text-sm font-medium">
          {[
            { label: "Sign in", active: !signup, search: {} },
            { label: "Create account", active: signup, search: { mode: "signup" } },
          ].map((tab) => (
            <Link
              key={tab.label}
              to="/auth"
              search={tab.search}
              replace
              className={cn(
                "rounded-lg py-2.5 text-center transition-colors",
                tab.active ? "bg-card text-foreground shadow-soft" : "text-muted-foreground",
              )}
            >
              {tab.label}
            </Link>
          ))}
        </div>

        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
          {signup && (
            <div className="space-y-1.5">
              <Label htmlFor="name">Full name</Label>
              <Input id="name" name="name" autoComplete="name" className="h-12 text-base" />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              className="h-12 text-base"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="password">Password</Label>
              {!signup && (
                <Link to="/forgot-password" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
                  Forgot password?
                </Link>
              )}
            </div>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete={signup ? "new-password" : "current-password"}
              className="h-12 text-base"
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="rounded-xl bg-secondary p-3 text-sm text-secondary-foreground">
              {notice}
            </p>
          )}
          <Button
            type="submit"
            size="lg"
            disabled={busy}
            className="h-12 w-full rounded-xl text-base shadow-glow"
          >
            {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}
          </Button>
        </form>

        <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
        </div>

        <div className="grid gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => withProvider("google")}
            className="h-12 w-full gap-2.5 rounded-xl border-[#747775] bg-white px-3 font-google text-sm font-medium text-[#1F1F1F] hover:bg-white/90 hover:text-[#1F1F1F] dark:border-[#8E918F] dark:bg-[#131314] dark:text-[#E3E3E3] dark:hover:bg-[#131314]/90 dark:hover:text-[#E3E3E3]"
          >
            <GoogleLogo /> Continue with Google
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => withProvider("lovable")}
            className="h-12 w-full gap-2.5 rounded-xl px-3 text-sm font-medium"
          >
            <LovableMark className="size-[18px]" /> Continue with Lovable
          </Button>
        </div>
      </main>
    </div>
  );
}
