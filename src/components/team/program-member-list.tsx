'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { unenrollFromProgram } from '@/actions/program';
import { toRupees } from '@/lib/utils';
import { Button } from '@/components/ui/button';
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
  const router = useRouter();

  function handleUnenroll() {
    if (!confirm('Unenroll this member from the program? They will remain in the team roster.')) {
      return;
    }

    startTransition(async () => {
      await unenrollFromProgram(programMemberId);
      router.refresh();
    });
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Unenroll member"
      onClick={handleUnenroll}
      disabled={isPending}
      className="h-8 w-8 text-muted-foreground hover:text-destructive"
    >
      <UserMinus className="h-4 w-4" />
    </Button>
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
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Phone</TableHead>
          {paymentActive && (
            <>
              <TableHead>Deposit Required</TableHead>
              <TableHead>Received</TableHead>
              <TableHead>Pending</TableHead>
              <TableHead>Balance</TableHead>
            </>
          )}
          <TableHead>Enrolled</TableHead>
          <TableHead className="w-10" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {members.map((member) => {
          const pending = depositAmount - member.totalReceived;
          return (
            <TableRow key={member.id}>
              <TableCell className="font-medium">{member.name}</TableCell>
              <TableCell>{member.email}</TableCell>
              <TableCell>{member.phone || '—'}</TableCell>
              {paymentActive && (
                <>
                  <TableCell>{toRupees(depositAmount)}</TableCell>
                  <TableCell>{toRupees(member.totalReceived)}</TableCell>
                  <TableCell>{toRupees(Math.max(0, pending))}</TableCell>
                  <TableCell>{toRupees(member.currentBalance)}</TableCell>
                </>
              )}
              <TableCell>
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
  );
}
