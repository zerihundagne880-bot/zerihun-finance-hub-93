import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis } from "recharts";
import { z } from "zod";

import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { totalsQuery } from "@/lib/data";
import {
  categoryShares,
  formatMoney,
  inMonth,
  lastMonths,
  monthLabel,
  monthlyTrend,
  monthOf,
  shiftMonth,
  summarize,
} from "@/lib/finance";
import { pageHead } from "@/lib/head";

const MONTHS_SHOWN = 6;

/** The month a report shows: the one asked for, or this month when none or a future one is. */
function reportMonth(asked: string | undefined, today: string): string {
  const current = monthOf(today);
  return asked && /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) && asked <= current ? asked : current;
}

function rangeQuery(month: string) {
  return totalsQuery(lastMonths(month, MONTHS_SHOWN)[0] ?? month, month);
}

export const Route = createFileRoute("/_authenticated/reports")({
  validateSearch: z.object({ month: z.string().optional() }),
  head: () => pageHead("Reports", "Monthly trends and where your money goes."),
  loaderDeps: ({ search }) => ({ month: search.month }),
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData(rangeQuery(reportMonth(deps.month, context.today)));
  },
  component: Reports,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const CHART = {
  income: { label: "Income", color: "var(--income)" },
  expenses: { label: "Expenses", color: "var(--expense)" },
} satisfies ChartConfig;

function Reports() {
  const { today } = Route.useRouteContext();
  const search = Route.useSearch();
  const month = reportMonth(search.month, today);
  const { data: rows } = useSuspenseQuery(rangeQuery(month));

  const trend = monthlyTrend(rows, lastMonths(month, MONTHS_SHOWN)).map((item) => ({
    ...item,
    label: monthLabel(item.month, true),
  }));
  const monthRows = inMonth(rows, month);
  const now = summarize(monthRows);
  const shares = categoryShares(monthRows);
  const isCurrent = month === monthOf(today);

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-5">
      <h1 className="text-2xl font-bold">Reports</h1>

      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-2xl border bg-card p-1.5 shadow-soft">
        <Button asChild variant="ghost" size="icon-lg">
          <Link to="/reports" search={{ month: shiftMonth(month, -1) }} aria-label="Previous month">
            <ChevronLeft />
          </Link>
        </Button>
        <p className="truncate text-center font-semibold" aria-live="polite">
          {monthLabel(month)}
        </p>
        {isCurrent ? (
          <Button variant="ghost" size="icon-lg" disabled aria-label="Next month">
            <ChevronRight />
          </Button>
        ) : (
          <Button asChild variant="ghost" size="icon-lg">
            <Link to="/reports" search={{ month: shiftMonth(month, 1) }} aria-label="Next month">
              <ChevronRight />
            </Link>
          </Button>
        )}
      </div>

      <dl className="grid grid-cols-3 gap-2">
        {[
          { label: "Income", value: now.income, tone: "text-income" },
          { label: "Expenses", value: now.expenses, tone: "text-expense" },
          { label: "Net", value: now.balance, tone: "" },
        ].map((item) => (
          <div key={item.label} className="min-w-0 rounded-2xl border bg-card p-3 shadow-soft">
            <dt className="text-xs text-muted-foreground">{item.label}</dt>
            <dd className={`mt-1 truncate text-sm font-semibold tabular-nums ${item.tone}`}>
              {formatMoney(item.value)}
            </dd>
          </div>
        ))}
      </dl>

      <section className="rounded-2xl border bg-card p-4 shadow-soft">
        <h2 className="font-semibold">Income and expenses, last {MONTHS_SHOWN} months</h2>
        <ChartContainer config={CHART} className="mt-4 h-56 w-full">
          <BarChart data={trend} accessibilityLayer>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Bar dataKey="income" fill="var(--color-income)" radius={4} />
            <Bar dataKey="expenses" fill="var(--color-expenses)" radius={4} />
          </BarChart>
        </ChartContainer>
        <div className="mt-2 flex justify-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-income" /> Income
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-expense" /> Expenses
          </span>
        </div>
        <table className="mt-4 w-full text-sm tabular-nums">
          <thead className="text-xs text-muted-foreground">
            <tr>
              <th className="py-1.5 text-left font-medium">Month</th>
              <th className="py-1.5 text-right font-medium">Income</th>
              <th className="py-1.5 text-right font-medium">Expenses</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {trend.toReversed().map((item) => (
              <tr key={item.month}>
                <td className="py-2">{monthLabel(item.month)}</td>
                <td className="py-2 text-right text-income">{formatMoney(item.income)}</td>
                <td className="py-2 text-right text-expense">{formatMoney(item.expenses)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="rounded-2xl border bg-card p-4 shadow-soft">
        <h2 className="font-semibold">Spending by category</h2>
        {shares.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            No expenses recorded in {monthLabel(month)}.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {shares.map((share) => (
              <li key={share.category}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 text-sm">
                  <span className="truncate font-medium">{share.category}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {formatMoney(share.total)} · {Math.round(share.percent)}%
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${share.percent}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
