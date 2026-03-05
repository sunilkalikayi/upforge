'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { editDebit } from '@/actions/deposits';
import { toPaise, toRupees } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Pencil } from 'lucide-react';

export function EditDebitDialog({
  transactionId,
  currentAmount,
  memberName,
}: {
  transactionId: string;
  currentAmount: number; // paise
  memberName: string;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [amount, setAmount] = useState((currentAmount / 100).toString());
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const rupees = parseFloat(amount);
    if (isNaN(rupees) || rupees < 1) {
      setError('Amount must be at least ₹1.');
      return;
    }
    if (rupees > 1000000) {
      setError('Amount cannot exceed ₹10,00,000.');
      return;
    }

    const paise = toPaise(rupees);

    startTransition(async () => {
      const result = await editDebit(transactionId, paise);
      if (result.error) {
        setError(result.error);
      } else {
        setOpen(false);
        router.refresh();
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={(v) => {
      setOpen(v);
      if (v) {
        setAmount((currentAmount / 100).toString());
        setError(null);
      }
    }}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Edit debit"
          className="h-8 w-8 text-muted-foreground hover:text-primary"
        >
          <Pencil className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Debit</DialogTitle>
          <DialogDescription>
            Edit the penalty amount for {memberName}. Current:{' '}
            {toRupees(currentAmount)}.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4">
          {error && (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <div className="grid gap-2">
            <Label htmlFor="edit-debit-amount">New Amount (₹)</Label>
            <Input
              id="edit-debit-amount"
              type="number"
              min="1"
              max="1000000"
              step="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={isPending}
              required
            />
          </div>

          <Button type="submit" className="w-full" disabled={isPending || !amount}>
            {isPending ? 'Saving...' : 'Update Amount'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
