import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { ConfirmDelete } from "@/components/confirm-delete";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { deleteTransaction, refreshMoney, saveTransaction } from "@/lib/data";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type Transaction,
  type TransactionType,
} from "@/lib/finance";
import { cn } from "@/lib/utils";

export interface TransactionDialogState {
  type: TransactionType;
  transaction?: Transaction;
}

/** The amount a person typed, as a number of Birr with two decimals, or null when it is not one. */
export function parseAmount(text: string): number | null {
  const amount = Number(text.replaceAll(",", "").trim());
  if (!Number.isFinite(amount) || amount <= 0 || amount > 999_999_999_999) return null;
  return Math.round(amount * 100) / 100;
}

function TransactionForm({
  state,
  today,
  onDone,
}: {
  state: TransactionDialogState;
  today: string;
  onDone: () => void;
}) {
  const { transaction } = state;
  const queryClient = useQueryClient();
  const [type, setType] = useState<TransactionType>(state.type);
  const [amount, setAmount] = useState(transaction ? String(transaction.amount) : "");
  const [category, setCategory] = useState(transaction?.category ?? "");
  const [date, setDate] = useState(transaction?.date ?? today);
  const [note, setNote] = useState(transaction?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const categories: readonly string[] = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const finish = async (message: string) => {
    await refreshMoney(queryClient);
    toast.success(message);
    onDone();
  };
  const save = useMutation({
    mutationFn: saveTransaction,
    onSuccess: () => finish(transaction ? "Changes saved" : "Transaction added"),
    onError: () => setError("Could not save. Check your connection and try again."),
  });
  const remove = useMutation({
    mutationFn: deleteTransaction,
    onSuccess: () => finish("Transaction deleted"),
    onError: () => setError("Could not delete. Check your connection and try again."),
  });
  const busy = save.isPending || remove.isPending;

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = parseAmount(amount);
    if (value === null) return setError("Enter an amount above zero");
    if (!categories.includes(category)) return setError("Choose a category");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError("Choose a date");
    setError(null);
    const values = { type, amount: value, category, date, note: note.trim() };
    save.mutate(transaction ? { id: transaction.id, ...values } : values);
  };

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="grid grid-cols-2 rounded-xl bg-muted p-1 text-sm font-medium">
        {(["expense", "income"] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={type === option}
            onClick={() => {
              setType(option);
              setCategory("");
            }}
            className={cn(
              "rounded-lg py-2.5 transition-colors",
              type === option ? "bg-card text-foreground shadow-soft" : "text-muted-foreground",
            )}
          >
            {option === "expense" ? "Expense" : "Income"}
          </button>
        ))}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="amount">Amount (Br)</Label>
        <Input
          id="amount"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          className="h-12 text-lg font-semibold tabular-nums"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="category">Category</Label>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger id="category" className="h-12 text-base">
            <SelectValue placeholder="Choose a category" />
          </SelectTrigger>
          <SelectContent>
            {categories.map((name) => (
              <SelectItem key={name} value={name} className="h-10">
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="date">Date</Label>
        <Input
          id="date"
          type="date"
          max={today}
          value={date}
          onChange={(event) => setDate(event.target.value)}
          className="h-12 text-base"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="note">Note (optional)</Label>
        <Input
          id="note"
          maxLength={200}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          className="h-12 text-base"
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="grid gap-2">
        <Button type="submit" disabled={busy} className="h-12 rounded-xl text-base">
          {save.isPending ? "Saving…" : transaction ? "Save changes" : "Add transaction"}
        </Button>
        {transaction && (
          <ConfirmDelete
            title="Delete this transaction?"
            description="It will be removed from your totals, budgets and reports."
            disabled={busy}
            onConfirm={() => remove.mutate(transaction.id)}
          />
        )}
      </div>
    </form>
  );
}

/** Add a new income or expense, or edit or delete an existing one. Closed while `state` is null. */
export function TransactionDialog({
  state,
  today,
  onClose,
}: {
  state: TransactionDialogState | null;
  today: string;
  onClose: () => void;
}) {
  return (
    <Dialog open={state !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{state?.transaction ? "Edit transaction" : "Add transaction"}</DialogTitle>
          <DialogDescription>Amounts are in Ethiopian Birr.</DialogDescription>
        </DialogHeader>
        {state && <TransactionForm state={state} today={today} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}
