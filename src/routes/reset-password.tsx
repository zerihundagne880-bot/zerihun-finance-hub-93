import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AuthFrame } from "@/components/auth-frame";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { recoveryQuery } from "@/lib/data";
import { pageHead } from "@/lib/head";
import { endRecovery, newPasswordForm } from "@/lib/password-reset";

export const Route = createFileRoute("/reset-password")({
  head: () => {
    const head = pageHead("Set a new password", "Choose a new password for your ZERIHUN AI FINANCE account.");
    return { meta: [...head.meta, { name: "robots", content: "noindex" }] };
  },
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const { data: allowed, isPending } = useQuery(recoveryQuery);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = newPasswordForm.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the form and try again");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const { error: failure } = await supabase.auth.updateUser({ password: parsed.data.password });
      if (failure) {
        setError(failure.message);
        return;
      }
      setSaved(true);
      endRecovery();
      // Whoever knew the old password is signed out everywhere else.
      await supabase.auth.signOut({ scope: "others" });
      toast.success("Your password has been changed");
      await navigate({ to: "/dashboard", replace: true });
    } finally {
      setBusy(false);
    }
  };

  if (saved) {
    return (
      <AuthFrame title="Password changed" intro="Taking you to your dashboard…">
        {null}
      </AuthFrame>
    );
  }

  if (isPending) {
    return (
      <AuthFrame title="Set a new password" intro="Checking your link…">
        {null}
      </AuthFrame>
    );
  }

  if (!allowed) {
    return (
      <AuthFrame
        title="This link no longer works"
        intro="Reset links work once and expire after a short time. Ask for a new one and open it on this device."
      >
        <Button asChild size="lg" className="mt-6 h-12 w-full rounded-xl text-base shadow-glow">
          <Link to="/forgot-password">Send a new link</Link>
        </Button>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title="Set a new password" intro="Choose a password you do not use anywhere else.">
      <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="password">New password</Label>
          <Input id="password" name="password" type="password" autoComplete="new-password" className="h-12 text-base" />
          <p className="text-xs text-muted-foreground">At least 8 characters.</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm">Repeat new password</Label>
          <Input id="confirm" name="confirm" type="password" autoComplete="new-password" className="h-12 text-base" />
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" disabled={busy} className="h-12 w-full rounded-xl text-base shadow-glow">
          {busy ? "Please wait…" : "Save new password"}
        </Button>
      </form>
    </AuthFrame>
  );
}
