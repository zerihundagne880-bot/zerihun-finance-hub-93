import { ArrowDownRight, ArrowUpRight } from "lucide-react";

import { dayLabel, formatMoney, type Transaction } from "@/lib/finance";
import { cn } from "@/lib/utils";

/** One income or expense in a list; tapping it opens it for editing. */
export function TransactionRow({
  transaction,
  onSelect,
}: {
  transaction: Transaction;
  onSelect: (transaction: Transaction) => void;
}) {
  const income = transaction.type === "income";
  return (
    <button
      type="button"
      onClick={() => onSelect(transaction)}
      aria-label={`Edit ${transaction.category} ${income ? "income" : "expense"} of ${formatMoney(transaction.amount)}`}
      className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60"
    >
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl",
          income ? "bg-income/15 text-income" : "bg-expense/15 text-expense",
        )}
      >
        {income ? <ArrowUpRight className="size-5" /> : <ArrowDownRight className="size-5" />}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-medium">{transaction.category}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {dayLabel(transaction.date)}
          {transaction.note ? ` · ${transaction.note}` : ""}
        </span>
      </span>
      <span
        className={cn(
          "shrink-0 text-sm font-semibold tabular-nums",
          income ? "text-income" : "text-expense",
        )}
      >
        {income ? "+" : "-"}
        {formatMoney(transaction.amount)}
      </span>
    </button>
  );
}
