'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { addAndEnrollMember } from '@/actions/program';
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

export function AddEnrollMemberDialog({ programId }: { programId: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = await addAndEnrollMember(programId, formData);
      if (result.error) {
        setError(result.error);
      } else {
        setOpen(false);
        router.refresh();
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2">
          <Plus className="h-4 w-4" />
          Add &amp; Enroll
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add &amp; Enroll Member</DialogTitle>
          <DialogDescription>
            Add a new member and enroll them in this program. They&apos;ll also be
            added to the team roster automatically.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4">
          {error && (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <div className="grid gap-2">
            <Label htmlFor="ae-name">Name</Label>
            <Input
              id="ae-name"
              name="name"
              type="text"
              placeholder="Member's full name"
              required
              minLength={2}
              maxLength={100}
              disabled={isPending}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="ae-email">Email</Label>
            <Input
              id="ae-email"
              name="email"
              type="email"
              placeholder="member@example.com"
              required
              disabled={isPending}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="ae-phone">Phone (optional)</Label>
            <Input
              id="ae-phone"
              name="phone"
              type="tel"
              placeholder="+91 9876543210"
              disabled={isPending}
            />
          </div>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? 'Adding & enrolling...' : 'Add & Enroll'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
