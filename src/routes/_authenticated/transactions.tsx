import { useSuspenseInfiniteQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { z } from "zod";

import { RouteError, RouteNotFound } from "@/components/route-states";
import { TransactionDialog, type TransactionDialogState } from "@/components/transaction-dialog";
import { TransactionRow } from "@/components/transaction-row";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { transactionsQuery, type TransactionFilters } from "@/lib/data";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/finance";
import { pageHead } from "@/lib/head";
import { cn } from "@/lib/utils";

interface SearchValues {
  q?: string | undefined;
  type?: string | undefined;
  category?: string | undefined;
}

function toFilters(search: SearchValues): TransactionFilters {
  return {
    ...(search.q ? { q: search.q } : {}),
    ...(search.type === "income" || search.type === "expense" ? { type: search.type } : {}),
    ...(search.category ? { category: search.category } : {}),
  };
}

const ALL = "all";
const CATEGORIES = [...new Set<string>([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])];
const TYPES = [
  { value: undefined, label: "All" },
  { value: "income", label: "Income" },
  { value: "expense", label: "Expenses" },
];

export const Route = createFileRoute("/_authenticated/transactions")({
  validateSearch: z.object({
    q: z.string().optional(),
    type: z.string().optional(),
    category: z.string().optional(),
  }),
  head: () => pageHead("Transaction history", "Search and filter every income and expense."),
  loaderDeps: ({ search }) => ({ q: search.q, type: search.type, category: search.category }),
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureInfiniteQueryData(transactionsQuery(toFilters(deps)));
  },
  component: Transactions,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Transactions() {
  const { today } = Route.useRouteContext();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const filters = toFilters(search);
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage } = useSuspenseInfiniteQuery(
    transactionsQuery(filters),
  );
  const [text, setText] = useState(search.q ?? "");
  const [dialog, setDialog] = useState<TransactionDialogState | null>(null);

  // The search runs shortly after the person stops typing.
  const current = search.q ?? "";
  useEffect(() => {
    if (text.trim() === current) return;
    const timer = setTimeout(() => {
      void navigate({
        to: ".",
        search: (prev) => ({ ...prev, q: text.trim() || undefined }),
        replace: true,
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [text, current, navigate]);

  const rows = data.pages.flatMap((page) => page.rows);
  const count = data.pages[0]?.count ?? 0;
  const filtered = Boolean(filters.q || filters.type || filters.category);

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <h1 className="truncate text-2xl font-bold">History</h1>
        <Button className="h-11 shrink-0 rounded-xl" onClick={() => setDialog({ type: "expense" })}>
          <Plus /> Add
        </Button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label="Search transactions"
          placeholder="Search notes and categories"
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="h-12 pl-9 text-base"
        />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2">
        <div className="grid grid-cols-3 rounded-xl bg-muted p-1 text-sm font-medium">
          {TYPES.map((option) => (
            <button
              key={option.label}
              type="button"
              aria-pressed={filters.type === option.value}
              onClick={() =>
                void navigate({
                  to: ".",
                  search: (prev) => ({ ...prev, type: option.value }),
                  replace: true,
                })
              }
              className={cn(
                "truncate rounded-lg py-2 transition-colors",
                filters.type === option.value
                  ? "bg-card text-foreground shadow-soft"
                  : "text-muted-foreground",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
        <Select
          value={filters.category ?? ALL}
          onValueChange={(value) =>
            void navigate({
              to: ".",
              search: (prev) => ({ ...prev, category: value === ALL ? undefined : value }),
              replace: true,
            })
          }
        >
          <SelectTrigger aria-label="Category" className="h-11 text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL} className="h-10">
              All categories
            </SelectItem>
            {CATEGORIES.map((name) => (
              <SelectItem key={name} value={name} className="h-10">
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <p className="text-sm text-muted-foreground" role="status">
        {count === 1 ? "1 transaction" : `${count} transactions`}
      </p>

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          {filtered
            ? "No transactions match your search."
            : "Nothing recorded yet. Tap Add to record your first one."}
        </p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card shadow-soft">
          {rows.map((transaction) => (
            <li key={transaction.id}>
              <TransactionRow
                transaction={transaction}
                onSelect={(t) => setDialog({ type: t.type, transaction: t })}
              />
            </li>
          ))}
        </ul>
      )}

      {hasNextPage && (
        <Button
          variant="outline"
          className="h-12 w-full rounded-xl"
          disabled={isFetchingNextPage}
          onClick={() => void fetchNextPage()}
        >
          {isFetchingNextPage ? "Loading…" : "Show more"}
        </Button>
      )}

      <TransactionDialog state={dialog} today={today} onClose={() => setDialog(null)} />
    </div>
  );
}
