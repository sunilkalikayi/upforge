'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { addCredit } from '@/actions/deposits';
import { toPaise } from '@/lib/utils';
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
import { Plus } from 'lucide-react';

export function AddCreditDialog({
  programMemberId,
  memberName,
}: {
  programMemberId: string;
  memberName: string;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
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
      const result = await addCredit(
        programMemberId,
        paise,
        description.trim() || undefined,
      );
      if (result.error) {
        setError(result.error);
      } else {
        setOpen(false);
        setAmount('');
        setDescription('');
        router.refresh();
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <Plus className="h-3.5 w-3.5" />
          Add Credit
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Credit</DialogTitle>
          <DialogDescription>
            Record a deposit received from {memberName}.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4">
          {error && (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <div className="grid gap-2">
            <Label htmlFor="credit-amount">Amount (₹)</Label>
            <Input
              id="credit-amount"
              type="number"
              min="1"
              max="1000000"
              step="1"
              placeholder="e.g. 500"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={isPending}
              required
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="credit-desc">Description (optional)</Label>
            <Input
              id="credit-desc"
              type="text"
              placeholder="e.g. Cash payment, UPI transfer"
              maxLength={200}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isPending}
            />
          </div>

          <Button type="submit" className="w-full" disabled={isPending || !amount}>
            {isPending ? 'Recording...' : 'Record Credit'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
