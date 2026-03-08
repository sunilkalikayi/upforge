'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { unenrollFromProgram } from '@/actions/program';
import { toRupees } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { UserMinus } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

type ProgramMemberRow = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  currentBalance: number; // paise
  totalReceived: number; // paise
  joinedAt: Date | null;
};

function UnenrollButton({ programMemberId }: { programMemberId: string }) {
  const [isPending, startTransition] = useTransition();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const router = useRouter();

  function handleUnenroll() {
    startTransition(async () => {
      await unenrollFromProgram(programMemberId);
      setConfirmOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Unenroll member"
        onClick={() => setConfirmOpen(true)}
        disabled={isPending}
        className="h-8 w-8 text-muted-foreground hover:text-destructive"
      >
        <UserMinus className="h-4 w-4" />
      </Button>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Unenroll Member"
        description="Unenroll this member from the program? They will remain in the team roster."
        confirmLabel="Unenroll"
        variant="destructive"
        isPending={isPending}
        onConfirm={handleUnenroll}
      />
    </>
  );
}

export function ProgramMemberList({
  members,
  depositAmount,
}: {
  members: ProgramMemberRow[];
  depositAmount: number; // paise, 0 = payment disabled
}) {
  const paymentActive = depositAmount > 0;

  if (members.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No members enrolled yet. Enroll members from the team roster or add new
        ones.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead className="hidden sm:table-cell">Email</TableHead>
          <TableHead className="hidden sm:table-cell">Phone</TableHead>
          {paymentActive && (
            <>
              <TableHead className="hidden sm:table-cell">Deposit Required</TableHead>
              <TableHead className="hidden sm:table-cell">Received</TableHead>
              <TableHead className="hidden sm:table-cell">Pending</TableHead>
              <TableHead>Balance</TableHead>
            </>
          )}
          <TableHead className="hidden sm:table-cell">Enrolled</TableHead>
          <TableHead className="w-10" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {members.map((member) => {
          const pending = depositAmount - member.totalReceived;
          return (
            <TableRow key={member.id}>
              <TableCell className="font-medium">{member.name}</TableCell>
              <TableCell className="hidden sm:table-cell">{member.email}</TableCell>
              <TableCell className="hidden sm:table-cell">{member.phone || '—'}</TableCell>
              {paymentActive && (
                <>
                  <TableCell className="hidden sm:table-cell">{toRupees(depositAmount)}</TableCell>
                  <TableCell className="hidden sm:table-cell">{toRupees(member.totalReceived)}</TableCell>
                  <TableCell className="hidden sm:table-cell">{toRupees(Math.max(0, pending))}</TableCell>
                  <TableCell>{toRupees(member.currentBalance)}</TableCell>
                </>
              )}
              <TableCell className="hidden sm:table-cell">
                {member.joinedAt
                  ? new Date(member.joinedAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })
                  : '—'}
              </TableCell>
              <TableCell>
                <UnenrollButton programMemberId={member.id} />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
    </div>
  );
}
