'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { enrollInProgram } from '@/actions/program';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { UserPlus } from 'lucide-react';

type RosterMember = {
  id: string;
  name: string;
  email: string;
};

export function EnrollMemberDialog({
  programId,
  roster,
}: {
  programId: string;
  roster: RosterMember[];
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function toggleMember(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function handleEnroll() {
    setError(null);

    startTransition(async () => {
      const result = await enrollInProgram(programId, Array.from(selected));
      if (result.error) {
        setError(result.error);
      } else {
        setOpen(false);
        setSelected(new Set());
        router.refresh();
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="gap-2">
          <UserPlus className="h-4 w-4" />
          Enroll from Roster
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Enroll Team Members</DialogTitle>
          <DialogDescription>
            Select members from your team roster to enroll in this program.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        )}

        {roster.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            No unenrolled team members available.
          </p>
        ) : (
          <div className="max-h-64 space-y-2 overflow-y-auto">
            {roster.map((member) => (
              <label
                key={member.id}
                className="flex items-center gap-3 rounded-md border p-3 hover:bg-muted/50"
              >
                <input
                  type="checkbox"
                  checked={selected.has(member.id)}
                  onChange={() => toggleMember(member.id)}
                  disabled={isPending}
                  className="h-4 w-4"
                />
                <div>
                  <p className="text-sm font-medium">{member.name}</p>
                  <p className="text-xs text-muted-foreground">{member.email}</p>
                </div>
              </label>
            ))}
          </div>
        )}

        <Button
          onClick={handleEnroll}
          disabled={isPending || selected.size === 0}
          className="w-full"
        >
          {isPending
            ? 'Enrolling...'
            : `Enroll ${selected.size} Member${selected.size !== 1 ? 's' : ''}`}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
