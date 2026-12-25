import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDownRight, ArrowUpRight, ChevronRight, Minus, Plus, TriangleAlert } from "lucide-react";
import { useState } from "react";

import { RouteError, RouteNotFound } from "@/components/route-states";
import { TransactionDialog, type TransactionDialogState } from "@/components/transaction-dialog";
import { TransactionRow } from "@/components/transaction-row";
import { Button } from "@/components/ui/button";
import { allTimeQuery, budgetsQuery, profileQuery, recentQuery, totalsQuery } from "@/lib/data";
import { budgetStatuses, formatMoney, monthLabel, monthOf, summarize } from "@/lib/finance";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => pageHead("Dashboard", "Your balance, income, expenses and budgets at a glance."),
  loader: async ({ context }) => {
    const month = monthOf(context.today);
    await Promise.all([
      context.queryClient.ensureQueryData(profileQuery),
      context.queryClient.ensureQueryData(allTimeQuery),
      context.queryClient.ensureQueryData(totalsQuery(month, month)),
      context.queryClient.ensureQueryData(budgetsQuery),
      context.queryClient.ensureQueryData(recentQuery),
    ]);
  },
  component: Dashboard,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Dashboard() {
  const { today } = Route.useRouteContext();
  const month = monthOf(today);
  const { data: profile } = useSuspenseQuery(profileQuery);
  const { data: all } = useSuspenseQuery(allTimeQuery);
  const { data: monthRows } = useSuspenseQuery(totalsQuery(month, month));
  const { data: budgets } = useSuspenseQuery(budgetsQuery);
  const { data: recent } = useSuspenseQuery(recentQuery);
  const [dialog, setDialog] = useState<TransactionDialogState | null>(null);

  const now = summarize(monthRows);
  const alerts = budgetStatuses(budgets, monthRows).filter((status) => status.state !== "ok");

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-5">
      <div>
        <p className="text-sm text-muted-foreground">Welcome back</p>
        <h1 className="truncate text-2xl font-bold">{profile.name || "Your finances"}</h1>
      </div>

      <section
        aria-label="Totals"
        className="rounded-3xl bg-hero p-5 text-primary-foreground shadow-glow dark:text-foreground"
      >
        <p className="text-xs font-medium opacity-80">Balance</p>
        <p className="mt-1 font-display text-4xl font-bold tabular-nums" data-testid="balance">
          {formatMoney(all.balance)}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="min-w-0 rounded-xl bg-background/15 p-3">
            <p className="flex items-center gap-1 text-xs opacity-80">
              <ArrowUpRight className="size-3.5" /> Total income
            </p>
            <p className="mt-0.5 truncate font-semibold tabular-nums" data-testid="total-income">
              {formatMoney(all.income)}
            </p>
          </div>
          <div className="min-w-0 rounded-xl bg-background/15 p-3">
            <p className="flex items-center gap-1 text-xs opacity-80">
              <ArrowDownRight className="size-3.5" /> Total expenses
            </p>
            <p className="mt-0.5 truncate font-semibold tabular-nums" data-testid="total-expenses">
              {formatMoney(all.expenses)}
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Button
          className="h-12 rounded-xl text-base"
          onClick={() => setDialog({ type: "income" })}
        >
          <Plus /> Add income
        </Button>
        <Button
          variant="outline"
          className="h-12 rounded-xl text-base"
          onClick={() => setDialog({ type: "expense" })}
        >
          <Minus /> Add expense
        </Button>
      </div>

      <section className="rounded-2xl border bg-card p-4 shadow-soft">
        <h2 className="text-sm font-semibold text-muted-foreground">{monthLabel(month)}</h2>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
          {[
            { label: "Income", value: now.income, tone: "text-income" },
            { label: "Expenses", value: now.expenses, tone: "text-expense" },
            { label: "Left", value: now.balance, tone: "" },
          ].map((item) => (
            <div key={item.label} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{item.label}</dt>
              <dd className={`mt-0.5 truncate font-semibold tabular-nums ${item.tone}`}>
                {formatMoney(item.value)}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {budgets.length === 0 ? (
        <Link
          to="/budgets"
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-dashed p-4 text-sm"
        >
          <span className="min-w-0">
            <span className="block font-semibold">Set a monthly budget</span>
            <span className="block text-muted-foreground">
              Choose a limit per category and get warned before you overspend.
            </span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
        </Link>
      ) : (
        alerts.length > 0 && (
          <section aria-label="Budget warnings" className="space-y-2">
            {alerts.map((status) => (
              <Link
                key={status.category}
                to="/budgets"
                className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-2xl border bg-card p-4 text-sm shadow-soft"
              >
                <TriangleAlert
                  className={`mt-0.5 size-5 shrink-0 ${status.state === "over" ? "text-expense" : "text-warning"}`}
                />
                <span className="min-w-0">
                  {status.state === "over"
                    ? `${status.category} is over budget by ${formatMoney(-status.remaining)}.`
                    : `${status.category} has used ${Math.round(status.percent)}% of its budget — ${formatMoney(status.remaining)} left.`}
                </span>
              </Link>
            ))}
          </section>
        )
      )}

      <section className="overflow-hidden rounded-2xl border bg-card shadow-soft">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 pt-4 pb-2">
          <h2 className="truncate font-semibold">Recent transactions</h2>
          <Link to="/transactions" className="shrink-0 text-sm font-medium text-primary">
            See all
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="px-4 pb-5 text-sm text-muted-foreground">
            Nothing recorded yet. Add your first income or expense above.
          </p>
        ) : (
          <ul className="divide-y">
            {recent.map((transaction) => (
              <li key={transaction.id}>
                <TransactionRow
                  transaction={transaction}
                  onSelect={(t) => setDialog({ type: t.type, transaction: t })}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <TransactionDialog state={dialog} today={today} onClose={() => setDialog(null)} />
    </div>
  );
}
