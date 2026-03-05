'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { removeTeamMember } from '@/actions/team';
import { Button } from '@/components/ui/button';
import { Trash2 } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

type TeamMemberRow = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  joinedAt: Date | null;
  programCount: number;
};

function RemoveButton({ teamMemberId }: { teamMemberId: string }) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function handleRemove() {
    if (!confirm('Remove this member from the team? They will also be unenrolled from all programs.')) {
      return;
    }

    startTransition(async () => {
      await removeTeamMember(teamMemberId);
      router.refresh();
    });
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Remove member"
      onClick={handleRemove}
      disabled={isPending}
      className="h-8 w-8 text-muted-foreground hover:text-destructive"
    >
      <Trash2 className="h-4 w-4" />
    </Button>
  );
}

export function TeamMemberList({ members }: { members: TeamMemberRow[] }) {
  if (members.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No members yet. Add your first team member to get started.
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
          <TableHead>Programs</TableHead>
          <TableHead>Joined</TableHead>
          <TableHead className="w-10" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {members.map((member) => (
          <TableRow key={member.id}>
            <TableCell className="font-medium">{member.name}</TableCell>
            <TableCell>{member.email}</TableCell>
            <TableCell>{member.phone || '—'}</TableCell>
            <TableCell>{member.programCount}</TableCell>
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
              <RemoveButton teamMemberId={member.id} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
