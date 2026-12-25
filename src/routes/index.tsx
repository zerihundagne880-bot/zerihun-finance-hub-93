import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  History,
  PiggyBank,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";

import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { sessionQuery } from "@/lib/data";
import { formatMoney } from "@/lib/finance";

const DESCRIPTION =
  "Track income and expenses, set monthly budgets, see clear reports and ask an AI assistant about your money.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ZERIHUN AI FINANCE — Smart money manager" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "ZERIHUN AI FINANCE — Smart money manager" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const FEATURES = [
  {
    icon: Wallet,
    title: "Income & expenses",
    text: "Add a transaction in seconds and always know where your money goes.",
  },
  {
    icon: PiggyBank,
    title: "Monthly budgets",
    text: "Set a limit per category and get warned before you overspend.",
  },
  {
    icon: BarChart3,
    title: "Reports & charts",
    text: "See monthly trends and your biggest spending categories at a glance.",
  },
  {
    icon: History,
    title: "Full history",
    text: "Search and filter every transaction you have ever recorded.",
  },
  {
    icon: Sparkles,
    title: "AI assistant",
    text: "Ask questions about your finances and get advice based on your numbers.",
  },
  {
    icon: ShieldCheck,
    title: "Private & secure",
    text: "Your data is tied to your account and only you can see it.",
  },
];

const PREVIEW_BARS = [
  { label: "Jul", income: 62, expense: 40 },
  { label: "Aug", income: 70, expense: 52 },
  { label: "Sep", income: 66, expense: 38 },
  { label: "Oct", income: 84, expense: 58 },
  { label: "Nov", income: 78, expense: 44 },
  { label: "Dec", income: 96, expense: 50 },
];

function PreviewCard() {
  return (
    <div className="rounded-3xl border bg-card p-4 shadow-soft sm:p-5" aria-label="Example dashboard">
      <div className="rounded-2xl bg-hero p-5 text-primary-foreground shadow-glow dark:text-foreground">
        <p className="text-xs font-medium opacity-80">Balance · example</p>
        <p className="mt-1 font-display text-3xl font-bold tabular-nums">{formatMoney(14000)}</p>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-background/15 p-3">
            <p className="flex items-center gap-1 text-xs opacity-80">
              <ArrowUpRight className="size-3.5" /> Income
            </p>
            <p className="mt-0.5 font-semibold tabular-nums">{formatMoney(20000)}</p>
          </div>
          <div className="rounded-xl bg-background/15 p-3">
            <p className="flex items-center gap-1 text-xs opacity-80">
              <ArrowDownRight className="size-3.5" /> Expenses
            </p>
            <p className="mt-0.5 font-semibold tabular-nums">{formatMoney(6000)}</p>
          </div>
        </div>
      </div>
      <div className="mt-5 flex h-28 items-end gap-3 px-1">
        {PREVIEW_BARS.map((bar) => (
          <div key={bar.label} className="flex h-full flex-1 flex-col justify-end gap-1.5">
            <div className="flex flex-1 items-end gap-1">
              <div className="flex-1 rounded-t-md bg-income" style={{ height: `${bar.income}%` }} />
              <div
                className="flex-1 rounded-t-md bg-expense/70"
                style={{ height: `${bar.expense}%` }}
              />
            </div>
            <p className="text-center text-[11px] text-muted-foreground">{bar.label}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 flex gap-3 rounded-2xl bg-secondary p-3 text-sm">
        <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
        <p className="min-w-0 text-secondary-foreground">
          You have used 90% of your Food budget. Spending {formatMoney(160)} a day keeps you on
          track.
        </p>
      </div>
    </div>
  );
}

function Index() {
  // Read after the page loads: the session is kept in the browser.
  const { data: session } = useQuery(sessionQuery);
  return (
    <div className="min-h-screen bg-page-glow">
      <header className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-4 sm:px-6">
        <Logo />
        <div className="flex shrink-0 items-center gap-1">
          <ThemeToggle />
          <Button asChild variant="ghost" size="lg" className="px-3">
            {session ? <Link to="/dashboard">Dashboard</Link> : <Link to="/auth">Sign in</Link>}
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <section className="grid items-center gap-10 pt-8 lg:grid-cols-2 lg:pt-16">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              <Sparkles className="size-3.5 text-primary" /> AI-powered money manager
            </p>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.05] sm:text-5xl lg:text-6xl">
              Know your money. <span className="text-primary">Grow your money.</span>
            </h1>
            <p className="mt-4 max-w-md text-base text-muted-foreground sm:text-lg">
              Record income and expenses, keep to a monthly budget and ask your AI assistant what
              to do next — all from your phone.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" className="h-12 rounded-xl text-base shadow-glow">
                <Link to="/auth" search={{ mode: "signup" }}>
                  Create free account <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12 rounded-xl text-base">
                <Link to="/auth">I already have an account</Link>
              </Button>
            </div>
          </div>
          <PreviewCard />
        </section>

        <section className="mt-20">
          <h2 className="text-2xl font-bold sm:text-3xl">Everything in one place</h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <li key={feature.title} className="rounded-2xl border bg-card p-5 shadow-soft">
                <span className="flex size-10 items-center justify-center rounded-xl bg-accent text-primary">
                  <feature.icon className="size-5" />
                </span>
                <h3 className="mt-4 text-lg font-semibold">{feature.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{feature.text}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="border-t px-4 py-6 text-center text-xs text-muted-foreground">
        © ZERIHUN AI FINANCE
      </footer>
    </div>
  );
}
