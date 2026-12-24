import { describe, expect, it } from "vitest";

import {
  budgetStatuses,
  categoryShares,
  expensesByCategory,
  formatMoney,
  inMonth,
  lastMonths,
  monthLabel,
  monthRange,
  monthlyTrend,
  shiftMonth,
  summarize,
  totalsAsTransactions,
  type Transaction,
} from "@/lib/finance";

const tx = (
  type: Transaction["type"],
  amount: number,
  category: string,
  date: string,
): Transaction => ({ id: `${type}-${amount}-${date}`, type, amount, category, note: "", date });

const transactions = [
  tx("income", 20000, "Salary", "2026-12-01"),
  tx("expense", 4000, "Food", "2026-12-03"),
  tx("expense", 500, "Food", "2026-12-10"),
  tx("expense", 1500, "Transport", "2026-12-12"),
  tx("expense", 9000, "Housing", "2026-11-02"),
  tx("income", 18000, "Salary", "2026-11-01"),
];

describe("finance", () => {
  it("balance is income minus expenses", () => {
    expect(summarize(inMonth(transactions, "2026-12"))).toEqual({
      income: 20000,
      expenses: 6000,
      balance: 14000,
    });
  });

  it("totals expenses per category, largest first, ignoring income", () => {
    expect(expensesByCategory(inMonth(transactions, "2026-12"))).toEqual([
      { category: "Food", total: 4500 },
      { category: "Transport", total: 1500 },
    ]);
  });

  it("marks a budget ok, near its limit, or over it", () => {
    const statuses = budgetStatuses(
      [
        { category: "Food", limit: 5000 },
        { category: "Transport", limit: 1000 },
        { category: "Health", limit: 2000 },
      ],
      inMonth(transactions, "2026-12"),
    );
    expect(statuses.map((s) => [s.category, s.spent, s.remaining, s.state])).toEqual([
      ["Food", 4500, 500, "near"],
      ["Transport", 1500, -500, "over"],
      ["Health", 0, 2000, "ok"],
    ]);
  });

  it("lists months across a year boundary and totals each", () => {
    expect(lastMonths("2027-01", 3)).toEqual(["2026-11", "2026-12", "2027-01"]);
    expect(monthlyTrend(transactions, ["2026-11", "2026-12"])).toEqual([
      { month: "2026-11", income: 18000, expenses: 9000, balance: 9000 },
      { month: "2026-12", income: 20000, expenses: 6000, balance: 14000 },
    ]);
  });

  it("formats money with the currency sign and two decimals", () => {
    expect(formatMoney(14000)).toBe("Br 14,000.00");
    expect(formatMoney(-500.5)).toBe("-Br 500.50");
    expect(formatMoney(12, "USD")).toBe("$ 12.00");
  });

  it("a month's date range ends on the first day of the next month", () => {
    expect(monthRange("2026-12")).toEqual({ from: "2026-12-01", to: "2027-01-01" });
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
    expect(monthLabel("2026-12")).toBe("Dec 2026");
  });

  it("totals summed by the database give the same balance as single transactions", () => {
    const totals = totalsAsTransactions([
      { month: "2026-12", type: "income", category: "Salary", total: 20000 },
      { month: "2026-12", type: "expense", category: "Food", total: 4500 },
      { month: "2026-12", type: "expense", category: "Transport", total: 1500 },
    ]);
    expect(summarize(inMonth(totals, "2026-12"))).toEqual(
      summarize(inMonth(transactions, "2026-12")),
    );
  });

  it("gives each category its share of all expenses", () => {
    expect(categoryShares(inMonth(transactions, "2026-12"))).toEqual([
      { category: "Food", total: 4500, percent: 75 },
      { category: "Transport", total: 1500, percent: 25 },
    ]);
  });
});
