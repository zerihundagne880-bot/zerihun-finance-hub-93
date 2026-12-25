import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus } from "lucide-react";
import { useState } from "react";

import { BudgetDialog, type BudgetDialogState } from "@/components/budget-dialog";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { budgetsQuery, totalsQuery } from "@/lib/data";
import {
  budgetStatuses,
  EXPENSE_CATEGORIES,
  formatMoney,
  monthLabel,
  monthOf,
  NEAR_LIMIT_PERCENT,
} from "@/lib/finance";
import { pageHead } from "@/lib/head";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/budgets")({
  head: () => pageHead("Monthly budgets", "Set a monthly limit per category and track it."),
  loader: async ({ context }) => {
    const month = monthOf(context.today);
    await Promise.all([
      context.queryClient.ensureQueryData(budgetsQuery),
      context.queryClient.ensureQueryData(totalsQuery(month, month)),
    ]);
  },
  component: Budgets,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const STATE_TEXT = { ok: "On track", near: "Almost used up", over: "Over budget" };

function Budgets() {
  const { today } = Route.useRouteContext();
  const month = monthOf(today);
  const { data: budgets } = useSuspenseQuery(budgetsQuery);
  const { data: monthRows } = useSuspenseQuery(totalsQuery(month, month));
  const [dialog, setDialog] = useState<BudgetDialogState | null>(null);

  const statuses = budgetStatuses(budgets, monthRows);
  const available = EXPENSE_CATEGORIES.filter(
    (name) => !budgets.some((budget) => budget.category === name),
  );
  const limit = statuses.reduce((sum, status) => sum + status.limit, 0);
  const spent = statuses.reduce((sum, status) => sum + status.spent, 0);

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold">Budgets</h1>
          <p className="text-sm text-muted-foreground">{monthLabel(month)}</p>
        </div>
        {available.length > 0 && (
          <Button className="h-11 shrink-0 rounded-xl" onClick={() => setDialog({})}>
            <Plus /> Add budget
          </Button>
        )}
      </div>

      {statuses.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          No budgets yet. Add one to set a monthly limit for a category; you are warned at{" "}
          {NEAR_LIMIT_PERCENT}% and when you go over.
        </p>
      ) : (
        <>
          <section className="rounded-2xl border bg-card p-4 shadow-soft">
            <p className="text-xs text-muted-foreground">Spent of all budgets this month</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums">
              {formatMoney(spent)}{" "}
              <span className="text-base font-medium text-muted-foreground">
                of {formatMoney(limit)}
              </span>
            </p>
          </section>

          <ul className="space-y-3">
            {statuses.map((status) => {
              const budget = budgets.find((b) => b.category === status.category);
              return (
                <li key={status.category} className="rounded-2xl border bg-card p-4 shadow-soft">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate font-semibold">{status.category}</h2>
                      <p className="text-sm text-muted-foreground tabular-nums">
                        {formatMoney(status.spent)} of {formatMoney(status.limit)}
                      </p>
                    </div>
                    {budget && (
                      <Button
                        variant="ghost"
                        size="icon-lg"
                        aria-label={`Edit ${status.category} budget`}
                        onClick={() => setDialog({ budget })}
                      >
                        <Pencil />
                      </Button>
                    )}
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`${status.category} budget used`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.min(100, Math.round(status.percent))}
                    className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted"
                  >
                    <div
                      className={cn(
                        "h-full rounded-full",
                        status.state === "over"
                          ? "bg-expense"
                          : status.state === "near"
                            ? "bg-warning"
                            : "bg-primary",
                      )}
                      style={{ width: `${Math.min(100, status.percent)}%` }}
                    />
                  </div>
                  <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-2 text-sm">
                    <p
                      className={cn(
                        "truncate font-medium",
                        status.state === "over"
                          ? "text-expense"
                          : status.state === "near"
                            ? "text-warning"
                            : "text-muted-foreground",
                      )}
                    >
                      {STATE_TEXT[status.state]} · {Math.round(status.percent)}%
                    </p>
                    <p className="shrink-0 tabular-nums text-muted-foreground">
                      {status.remaining >= 0
                        ? `${formatMoney(status.remaining)} left`
                        : `${formatMoney(-status.remaining)} over`}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <BudgetDialog state={dialog} available={available} onClose={() => setDialog(null)} />
    </div>
  );
}
