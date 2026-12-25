import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";

/** The shared frame of the small account pages: back link, theme switch, logo and heading. */
export function AuthFrame({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-page-glow">
      <header className="mx-auto grid w-full max-w-md grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-4">
        <Link to="/auth" className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
          <ArrowLeft className="size-4 shrink-0" /> Back to sign in
        </Link>
        <ThemeToggle />
      </header>
      <main className="mx-auto w-full max-w-md flex-1 px-4 pb-10">
        <Logo className="mt-4" />
        <h1 className="mt-6 text-3xl font-bold">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{intro}</p>
        {children}
      </main>
    </div>
  );
}
