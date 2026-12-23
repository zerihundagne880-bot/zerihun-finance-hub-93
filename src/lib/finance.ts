export type TransactionType = "income" | "expense";

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  category: string;
  note: string;
  /** Calendar day, YYYY-MM-DD. */
  date: string;
}

export interface Budget {
  category: string;
  limit: number;
}

export type BudgetState = "ok" | "near" | "over";

export interface BudgetStatus extends Budget {
  spent: number;
  remaining: number;
  percent: number;
  state: BudgetState;
}

export const EXPENSE_CATEGORIES = [
  "Food",
  "Transport",
  "Housing",
  "Utilities",
  "Health",
  "Education",
  "Shopping",
  "Entertainment",
  "Other",
] as const;

export const INCOME_CATEGORIES = ["Salary", "Business", "Freelance", "Gift", "Other"] as const;

/** A budget counts as nearly used up from this share of its limit. */
export const NEAR_LIMIT_PERCENT = 80;

const CURRENCY_SYMBOLS: Record<string, string> = { ETB: "Br", USD: "$" };

export function formatMoney(amount: number, currency = "ETB"): string {
  const symbol = CURRENCY_SYMBOLS[currency] ?? currency;
  const value = Math.abs(amount).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${amount < 0 ? "-" : ""}${symbol} ${value}`;
}

/** The month of a YYYY-MM-DD date, as YYYY-MM. */
export function monthOf(date: string): string {
  return date.slice(0, 7);
}

export function inMonth(transactions: Transaction[], month: string): Transaction[] {
  return transactions.filter((t) => monthOf(t.date) === month);
}

export function summarize(transactions: Transaction[]) {
  let income = 0;
  let expenses = 0;
  for (const t of transactions) {
    if (t.type === "income") income += t.amount;
    else expenses += t.amount;
  }
  return { income, expenses, balance: income - expenses };
}

/** Expense totals per category, largest first. */
export function expensesByCategory(transactions: Transaction[]) {
  const totals = new Map<string, number>();
  for (const t of transactions) {
    if (t.type !== "expense") continue;
    totals.set(t.category, (totals.get(t.category) ?? 0) + t.amount);
  }
  return [...totals]
    .map(([category, total]) => ({ category, total }))
    .toSorted((a, b) => b.total - a.total);
}

/** How much of each budget the given month's transactions have used. */
export function budgetStatuses(budgets: Budget[], monthTransactions: Transaction[]): BudgetStatus[] {
  const spentBy = new Map(expensesByCategory(monthTransactions).map((c) => [c.category, c.total]));
  return budgets.map((budget) => {
    const spent = spentBy.get(budget.category) ?? 0;
    const percent = budget.limit > 0 ? (spent / budget.limit) * 100 : 0;
    const state: BudgetState =
      spent > budget.limit ? "over" : percent >= NEAR_LIMIT_PERCENT ? "near" : "ok";
    return { ...budget, spent, remaining: budget.limit - spent, percent, state };
  });
}

/** The `count` months ending at `month` (YYYY-MM), oldest first. */
export function lastMonths(month: string, count: number): string[] {
  const [yearText = "", monthText = ""] = month.split("-");
  const start = Number(yearText) * 12 + Number(monthText) - 1;
  return Array.from({ length: count }, (_, i) => {
    const index = start - (count - 1 - i);
    return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
  });
}

/** Income and expense totals for each of the given months. */
export function monthlyTrend(transactions: Transaction[], months: string[]) {
  return months.map((month) => ({ month, ...summarize(inMonth(transactions, month)) }));
}
