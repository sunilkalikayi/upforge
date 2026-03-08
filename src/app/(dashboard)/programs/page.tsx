import { auth } from '@/lib/auth/config';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { programs, teams, programMembers } from '@/lib/db/schema';
import { eq, and, sql } from 'drizzle-orm';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/page-header';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Plus, Users } from 'lucide-react';
import { toRupees } from '@/lib/utils';
import { CopyInviteLink } from '@/components/copy-invite-link';

export default async function ProgramsPage() {
  const session = await auth();
  if (!session?.user) redirect('/login');

  const user = session.user as { id: string; role: string };

  if (user.role !== 'TEAM_ADMIN' && user.role !== 'SUPER_ADMIN') {
    redirect('/member');
  }

  // Get all teams owned by this admin
  const adminTeams = await db
    .select({ id: teams.id, name: teams.name })
    .from(teams)
    .where(eq(teams.adminId, user.id));

  if (adminTeams.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Invite Links"
          actions={
            <Link href="/programs/create">
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Create Program
              </Button>
            </Link>
          }
        />
        <Card>
          <CardHeader className="text-center">
            <CardTitle>No programs yet</CardTitle>
            <CardDescription>
              Create your first standalone program and share the invite link with members.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <Link href="/programs/create">
              <Button>Create Program</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const teamIds = adminTeams.map((t) => t.id);
  const teamNameMap = new Map(adminTeams.map((t) => [t.id, t.name]));

  // Get all programs across all admin's teams with member counts
  const allPrograms = await db
    .select({
      id: programs.id,
      name: programs.name,
      teamId: programs.teamId,
      penaltyAmount: programs.penaltyAmount,
      depositAmount: programs.depositAmount,
      inviteCode: programs.inviteCode,
      isActive: programs.isActive,
      memberCount: sql<number>`(
        SELECT COUNT(*) FROM program_members
        WHERE program_members.program_id = ${programs.id}
        AND program_members.is_active = true
      )`,
    })
    .from(programs)
    .where(
      teamIds.length === 1
        ? eq(programs.teamId, teamIds[0])
        : sql`${programs.teamId} IN (${sql.join(teamIds.map(id => sql`${id}`), sql`, `)})`
    )
    .orderBy(programs.createdAt);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invite Links"
        subtitle="Share invite links so members can join your programs"
        actions={
          <Link href="/programs/create">
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Create Program
            </Button>
          </Link>
        }
      />

      {allPrograms.length === 0 ? (
        <Card>
          <CardHeader className="text-center">
            <CardTitle>No programs yet</CardTitle>
            <CardDescription>
              Create your first program and share the invite link with members.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Program</TableHead>
                <TableHead className="hidden sm:table-cell">Team</TableHead>
                <TableHead className="hidden md:table-cell">Penalty</TableHead>
                <TableHead>
                  <span className="flex items-center gap-1">
                    <Users className="h-4 w-4" />
                    Members
                  </span>
                </TableHead>
                <TableHead>Invite Link</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {allPrograms.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <Link
                      href={`/team/programs/${p.id}/attendance`}
                      className="font-medium hover:underline"
                    >
                      {p.name}
                    </Link>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-muted-foreground">
                    {teamNameMap.get(p.teamId) || '—'}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {toRupees(p.penaltyAmount)}
                  </TableCell>
                  <TableCell>{Number(p.memberCount)}</TableCell>
                  <TableCell>
                    {p.inviteCode ? (
                      <CopyInviteLink inviteCode={p.inviteCode} />
                    ) : (
                      <span className="text-sm text-muted-foreground">—</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
