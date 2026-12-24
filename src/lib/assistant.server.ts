import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import {
  budgetStatuses,
  expensesByCategory,
  formatMoney,
  inMonth,
  lastMonths,
  monthLabel,
  monthOf,
  monthRange,
  monthlyTrend,
  summarize,
  toTransactionType,
  totalsAsTransactions,
} from "@/lib/finance";

type UserClient = ReturnType<typeof createClient<Database>>;

/** A database client that acts as the caller, or null when the request carries no valid sign-in. */
export async function authenticate(
  request: Request,
): Promise<{ supabase: UserClient; userId: string } | null> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!url || !key || token.split(".").length !== 3) return null;

  const supabase = createClient<Database>(url, key, {
    global: {
      headers: { Authorization: `Bearer ${token}` },
      // The publishable key is not a JWT: it travels as `apikey`, next to the caller's bearer.
      fetch: (input, init) => {
        const headers = new Headers(input instanceof Request ? input.headers : undefined);
        new Headers(init?.headers).forEach((value, name) => headers.set(name, value));
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.getClaims(token);
  const userId = data?.claims.sub;
  if (error || !userId) return null;
  return { supabase, userId };
}

function check(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

/** The caller's own numbers as text for the assistant, worked out with the app's money maths. */
export async function financeSummary(supabase: UserClient, today: string): Promise<string> {
  const month = monthOf(today);
  const months = lastMonths(month, 6);
  const [profile, totals, allTime, budgets, recent] = await Promise.all([
    supabase.from("profiles").select("display_name").maybeSingle(),
    supabase.rpc("category_totals", {
      from_date: monthRange(months[0] ?? month).from,
      to_date: monthRange(month).to,
    }),
    supabase.rpc("all_time_totals"),
    supabase.from("budgets").select("category, limit_amount"),
    supabase
      .from("transactions")
      .select("type, amount, category, note, date")
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(15),
  ]);
  for (const result of [profile, totals, allTime, budgets, recent]) check(result.error);

  const summed = totalsAsTransactions(
    (totals.data ?? []).map((row) => ({
      month: row.month,
      type: toTransactionType(row.type),
      category: row.category,
      total: Number(row.total),
    })),
  );
  const thisMonth = inMonth(summed, month);
  const now = summarize(thisMonth);
  const all = summarize(
    totalsAsTransactions([
      { month: "", type: "income", category: "", total: Number(allTime.data?.[0]?.income ?? 0) },
      { month: "", type: "expense", category: "", total: Number(allTime.data?.[0]?.expenses ?? 0) },
    ]),
  );
  const statuses = budgetStatuses(
    (budgets.data ?? []).map((b) => ({ category: b.category, limit: Number(b.limit_amount) })),
    thisMonth,
  );
  const list = (lines: string[]) => (lines.length > 0 ? lines.join("\n") : "- none recorded");

  return [
    `Today is ${today}. All amounts are in Ethiopian Birr (Br).`,
    `User's name: ${profile.data?.display_name || "not given"}`,
    `All time: income ${formatMoney(all.income)}, expenses ${formatMoney(all.expenses)}, balance ${formatMoney(all.balance)}.`,
    `This month (${monthLabel(month)}): income ${formatMoney(now.income)}, expenses ${formatMoney(now.expenses)}, net ${formatMoney(now.balance)}.`,
    "Last 6 months (income / expenses / net):",
    list(
      monthlyTrend(summed, months).map(
        (m) =>
          `- ${monthLabel(m.month)}: ${formatMoney(m.income)} / ${formatMoney(m.expenses)} / ${formatMoney(m.balance)}`,
      ),
    ),
    "This month's spending by category:",
    list(expensesByCategory(thisMonth).map((c) => `- ${c.category}: ${formatMoney(c.total)}`)),
    "Monthly budgets and how much is used this month:",
    list(
      statuses.map(
        (s) =>
          `- ${s.category}: limit ${formatMoney(s.limit)}, spent ${formatMoney(s.spent)} (${Math.round(s.percent)}%), ${s.state === "over" ? "over the limit" : s.state === "near" ? "close to the limit" : "on track"}`,
      ),
    ),
    "Most recent transactions:",
    list(
      (recent.data ?? []).map(
        (t) =>
          `- ${t.date} ${t.type} ${t.category} ${formatMoney(Number(t.amount))}${t.note ? ` (${t.note})` : ""}`,
      ),
    ),
  ].join("\n");
}

export const ASSISTANT_INSTRUCTIONS = `You are the money assistant inside ZERIHUN AI FINANCE, a personal finance app.
Answer questions about the user's own income, expenses, budgets and saving, using only the figures given below. Never invent a figure; if something is not in the data, say so and suggest recording it in the app.
Write amounts as "Br 1,234.00". Be warm, direct and practical: short paragraphs or a few bullet points, with one or two concrete next steps when advice is asked for.
You give general guidance, not professional financial, tax or legal advice. Reply in the language the user writes in.`;
