import { createFileRoute, Link } from "@tanstack/react-router";
import { MailCheck } from "lucide-react";
import { useState, type FormEvent } from "react";

import { AuthFrame } from "@/components/auth-frame";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/head";
import { emailRule } from "@/lib/password-reset";

export const Route = createFileRoute("/forgot-password")({
  head: () => pageHead("Forgot password", "Get an email link to set a new ZERIHUN AI FINANCE password."),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = emailRule.safeParse(new FormData(event.currentTarget).get("email"));
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a valid email address");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const { error: failure } = await supabase.auth.resetPasswordForEmail(parsed.data, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      const status = failure?.status ?? 0;
      if (status === 429) setError("Too many requests. Wait a few minutes, then try again.");
      // Only a lost connection or a server fault is reported. Every other refusal (an
      // address that cannot receive email, for one) gets the same answer as success, so
      // nobody can use this page to find out who is registered.
      else if (failure && (status === 0 || status >= 500))
        setError("We could not send the email. Check your connection and try again.");
      else setSentTo(parsed.data);
    } finally {
      setBusy(false);
    }
  };

  if (sentTo) {
    return (
      <AuthFrame title="Check your email" intro="One more step to get back in.">
        <div role="status" className="mt-6 rounded-xl bg-secondary p-4 text-sm text-secondary-foreground">
          <MailCheck className="mb-2 size-6 text-primary" aria-hidden="true" />
          <p>
            If <span className="font-semibold break-all">{sentTo}</span> has an account, a link to set a new
            password is on its way. The link works once and stops working after a short time.
          </p>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          Nothing after a few minutes? Look in your spam folder, or send it again.
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => setSentTo(null)}
          className="mt-4 h-12 w-full rounded-xl text-base"
        >
          Use a different email
        </Button>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title="Forgot your password?" intro="Enter your email and we will send you a link to set a new one.">
      <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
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
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" disabled={busy} className="h-12 w-full rounded-xl text-base shadow-glow">
          {busy ? "Please wait…" : "Send reset link"}
        </Button>
      </form>
      <p className="mt-6 text-sm text-muted-foreground">
        Signed up with Google or Lovable? You have no password here:{" "}
        <Link to="/auth" className="font-medium text-primary underline-offset-4 hover:underline">
          sign in with that button
        </Link>{" "}
        instead.
      </p>
    </AuthFrame>
  );
}
