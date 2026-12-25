import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { ConfirmDelete } from "@/components/confirm-delete";
import { parseAmount } from "@/components/transaction-dialog";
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
import { deleteBudget, refreshMoney, saveBudget, type BudgetRow } from "@/lib/data";

/** `budget` is the one being edited; without it the dialog adds a new one. */
export interface BudgetDialogState {
  budget?: BudgetRow;
}

function BudgetForm({
  state,
  available,
  onDone,
}: {
  state: BudgetDialogState;
  available: string[];
  onDone: () => void;
}) {
  const { budget } = state;
  const queryClient = useQueryClient();
  const [category, setCategory] = useState(budget?.category ?? "");
  const [limit, setLimit] = useState(budget ? String(budget.limit) : "");
  const [error, setError] = useState<string | null>(null);

  const finish = async (message: string) => {
    await refreshMoney(queryClient);
    toast.success(message);
    onDone();
  };
  const save = useMutation({
    mutationFn: saveBudget,
    onSuccess: () => finish("Budget saved"),
    onError: () => setError("Could not save. Check your connection and try again."),
  });
  const remove = useMutation({
    mutationFn: deleteBudget,
    onSuccess: () => finish("Budget deleted"),
    onError: () => setError("Could not delete. Check your connection and try again."),
  });
  const busy = save.isPending || remove.isPending;

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = parseAmount(limit);
    if (!category) return setError("Choose a category");
    if (value === null) return setError("Enter a monthly limit above zero");
    setError(null);
    save.mutate({ category, limit: value });
  };

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="budget-category">Category</Label>
        {budget ? (
          <p className="flex h-12 items-center rounded-md border bg-muted px-3 text-base">
            {budget.category}
          </p>
        ) : (
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger id="budget-category" className="h-12 text-base">
              <SelectValue placeholder="Choose a category" />
            </SelectTrigger>
            <SelectContent>
              {available.map((name) => (
                <SelectItem key={name} value={name} className="h-10">
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="budget-limit">Monthly limit (Br)</Label>
        <Input
          id="budget-limit"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          value={limit}
          onChange={(event) => setLimit(event.target.value)}
          className="h-12 text-lg font-semibold tabular-nums"
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="grid gap-2">
        <Button type="submit" disabled={busy} className="h-12 rounded-xl text-base">
          {save.isPending ? "Saving…" : "Save budget"}
        </Button>
        {budget && (
          <ConfirmDelete
            title={`Delete the ${budget.category} budget?`}
            description="Your transactions stay; only the monthly limit is removed."
            disabled={busy}
            onConfirm={() => remove.mutate(budget.id)}
          />
        )}
      </div>
    </form>
  );
}

/** Set, change or delete the monthly limit of one category. Closed while `state` is null. */
export function BudgetDialog({
  state,
  available,
  onClose,
}: {
  state: BudgetDialogState | null;
  available: string[];
  onClose: () => void;
}) {
  return (
    <Dialog open={state !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{state?.budget ? "Edit budget" : "Add budget"}</DialogTitle>
          <DialogDescription>
            The limit applies to each calendar month and starts again on the 1st.
          </DialogDescription>
        </DialogHeader>
        {state && <BudgetForm state={state} available={available} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}
