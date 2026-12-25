import { infiniteQueryOptions, queryOptions, type QueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { isRecovery } from "@/lib/password-reset";
import {
  monthRange,
  summarize,
  toTransactionType,
  totalsAsTransactions,
  type Budget,
  type Transaction,
  type TransactionType,
} from "@/lib/finance";

/** Reads and writes of the signed-in person's own data; the database only returns their rows. */

export interface BudgetRow extends Budget {
  id: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  parts: { type: "text"; text: string }[];
}

export interface TransactionFilters {
  q?: string;
  type?: TransactionType;
  category?: string;
}

export interface TransactionInput {
  id?: string;
  type: TransactionType;
  amount: number;
  category: string;
  note: string;
  date: string;
}

const TRANSACTION_COLUMNS = "id, type, amount, category, note, date";
export const PAGE_SIZE = 30;

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

interface TransactionRecord {
  id: string;
  type: string;
  amount: number;
  category: string;
  note: string;
  date: string;
}

function toTransaction(row: TransactionRecord): Transaction {
  return { ...row, type: toTransactionType(row.type), amount: row.amount };
}

/** Whether this tab may set a new password: opened from a reset email and still signed in by it. */
export const recoveryQuery = queryOptions({
  queryKey: ["recovery"],
  queryFn: async () => {
    const { data } = await supabase.auth.getSession();
    return data.session !== null && isRecovery();
  },
  staleTime: 0,
  gcTime: 0,
});

export const sessionQuery = queryOptions({
  queryKey: ["session"],
  queryFn: async () => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    return user ? { id: user.id, email: user.email ?? "" } : null;
  },
});

export const profileQuery = queryOptions({
  queryKey: ["profile"],
  queryFn: async () => {
    const { data, error } = await supabase.from("profiles").select("display_name").maybeSingle();
    fail(error);
    return { name: data?.display_name ?? "" };
  },
});

/** Income and expenses the database summed per month and category, from one month to another. */
export function totalsQuery(fromMonth: string, toMonth: string) {
  return queryOptions({
    queryKey: ["totals", fromMonth, toMonth],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("category_totals", {
        from_date: monthRange(fromMonth).from,
        to_date: monthRange(toMonth).to,
      });
      fail(error);
      return totalsAsTransactions(
        (data ?? []).map((row) => ({
          month: row.month,
          type: toTransactionType(row.type),
          category: row.category,
          total: row.total,
        })),
      );
    },
  });
}

export const allTimeQuery = queryOptions({
  queryKey: ["all-time"],
  queryFn: async () => {
    const { data, error } = await supabase.rpc("all_time_totals");
    fail(error);
    const row = data?.[0];
    return summarize(
      totalsAsTransactions([
        { month: "", type: "income", category: "", total: row?.income ?? 0 },
        { month: "", type: "expense", category: "", total: row?.expenses ?? 0 },
      ]),
    );
  },
});

export const budgetsQuery = queryOptions({
  queryKey: ["budgets"],
  queryFn: async (): Promise<BudgetRow[]> => {
    const { data, error } = await supabase
      .from("budgets")
      .select("id, category, limit_amount")
      .order("category");
    fail(error);
    return (data ?? []).map((row) => ({
      id: row.id,
      category: row.category,
      limit: row.limit_amount,
    }));
  },
});

export const recentQuery = queryOptions({
  queryKey: ["transactions", "recent"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("transactions")
      .select(TRANSACTION_COLUMNS)
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(5);
    fail(error);
    return (data ?? []).map(toTransaction);
  },
});

/** Characters that have a meaning in a search filter are dropped from what the person typed. */
function searchTerm(q: string | undefined): string {
  return (q ?? "").replace(/[%_,()*"\\]/g, " ").trim();
}

export function transactionsQuery(filters: TransactionFilters) {
  const term = searchTerm(filters.q);
  return infiniteQueryOptions({
    queryKey: ["transactions", "list", term, filters.type ?? "", filters.category ?? ""],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      let query = supabase
        .from("transactions")
        .select(TRANSACTION_COLUMNS, { count: "exact" })
        .order("date", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(pageParam, pageParam + PAGE_SIZE - 1);
      if (filters.type) query = query.eq("type", filters.type);
      if (filters.category) query = query.eq("category", filters.category);
      if (term) query = query.or(`note.ilike.%${term}%,category.ilike.%${term}%`);
      const { data, error, count } = await query;
      fail(error);
      return { rows: (data ?? []).map(toTransaction), count: count ?? 0 };
    },
    getNextPageParam: (last, pages) => {
      const received = pages.reduce((sum, page) => sum + page.rows.length, 0);
      return last.rows.length > 0 && received < last.count ? received : undefined;
    },
  });
}

export const chatQuery = queryOptions({
  queryKey: ["chat"],
  // The page updates this list itself while an answer arrives.
  staleTime: Infinity,
  queryFn: async (): Promise<ChatMessage[]> => {
    const { data, error } = await supabase
      .from("chat_messages")
      .select("id, role, content")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(100);
    fail(error);
    return (data ?? []).toReversed().map((row) => ({
      id: row.id,
      role: row.role === "user" ? "user" : "assistant",
      parts: [{ type: "text", text: row.content }],
    }));
  },
});

export async function saveTransaction({ id, ...values }: TransactionInput): Promise<void> {
  const { error } = id
    ? await supabase.from("transactions").update(values).eq("id", id)
    : await supabase.from("transactions").insert(values);
  fail(error);
}

export async function deleteTransaction(id: string): Promise<void> {
  const { error } = await supabase.from("transactions").delete().eq("id", id);
  fail(error);
}

export async function saveBudget(budget: Budget): Promise<void> {
  const { error } = await supabase
    .from("budgets")
    .upsert(
      { category: budget.category, limit_amount: budget.limit },
      { onConflict: "user_id,category" },
    );
  fail(error);
}

export async function deleteBudget(id: string): Promise<void> {
  const { error } = await supabase.from("budgets").delete().eq("id", id);
  fail(error);
}

export async function clearChat(userId: string): Promise<void> {
  const { error } = await supabase.from("chat_messages").delete().eq("user_id", userId);
  fail(error);
}

/** After a change to transactions or budgets, reload every figure that depends on them. */
export async function refreshMoney(queryClient: QueryClient): Promise<void> {
  await Promise.all(
    [["transactions"], ["totals"], ["all-time"], ["budgets"]].map((queryKey) =>
      queryClient.invalidateQueries({ queryKey }),
    ),
  );
}
