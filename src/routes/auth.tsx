import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  email: z.string().trim().email("Enter a valid email address").max(255),
  password: z.string().min(8, "Use at least 8 characters").max(72),
});

function AuthPage() {
  const { mode } = Route.useSearch();
  const signup = mode === "signup";
  const [error, setError] = useState<string | null>(null);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = (signup ? credentials : credentials.omit({ name: true })).safeParse(
      Object.fromEntries(form),
    );
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the form and try again");
      return;
    }
    setError(null);
    // Accounts are connected once the owner picks where data is stored.
    toast.info("Accounts are not connected yet", {
      description: "Sign-in will work as soon as data storage is set up.",
    });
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
            <Label htmlFor="password">Password</Label>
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
          <Button type="submit" size="lg" className="h-12 w-full rounded-xl text-base shadow-glow">
            {signup ? "Create account" : "Sign in"}
          </Button>
        </form>
      </main>
    </div>
  );
}
