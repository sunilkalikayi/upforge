import { auth } from '@/lib/auth/config';
import { redirect, notFound } from 'next/navigation';
import { db } from '@/lib/db';
import {
  programs,
  programMembers,
  teamMembers,
  users,
} from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { getTeamForUser } from '@/lib/auth/team-access';
import { ProgramMemberList } from '@/components/team/program-member-list';
import { EnrollMemberDialog } from '@/components/team/enroll-member-dialog';
import { AddEnrollMemberDialog } from '@/components/team/add-enroll-member-dialog';
import { PageHeader } from '@/components/page-header';
import { getProgramContext } from '@/lib/queries/program-context';

export default async function ProgramMembersPage({
  params,
}: {
  params: Promise<{ programId: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect('/login');

  const { programId } = await params;
  const user = session.user as { id: string; role: string };

  const teamId = await getTeamForUser(user, programId);
  if (!teamId) redirect(user.role === 'SUPER_ADMIN' ? '/admin' : '/team/create');

  const ctx = await getProgramContext(programId);
  if (!ctx) redirect('/team');

  // Get program
  const programResults = await db
    .select()
    .from(programs)
    .where(and(eq(programs.id, programId), eq(programs.teamId, teamId)))
    .limit(1);

  if (programResults.length === 0) notFound();

  const program = programResults[0];

  // Get enrolled members
  const enrolled = await db
    .select({
      id: programMembers.id,
      teamMemberId: programMembers.teamMemberId,
      name: users.name,
      email: users.email,
      phone: users.phone,
      currentBalance: programMembers.currentBalance,
      totalReceived: programMembers.totalReceived,
      joinedAt: programMembers.joinedAt,
    })
    .from(programMembers)
    .innerJoin(
      teamMembers,
      eq(programMembers.teamMemberId, teamMembers.id),
    )
    .innerJoin(users, eq(teamMembers.userId, users.id))
    .where(
      and(
        eq(programMembers.programId, programId),
        eq(programMembers.isActive, true),
      ),
    )
    .orderBy(users.name);

  // Get team roster members NOT enrolled in this program (for enrollment dialog)
  const enrolledTmIds = new Set(enrolled.map((e) => e.teamMemberId));

  const allRoster = await db
    .select({
      id: teamMembers.id,
      name: users.name,
      email: users.email,
    })
    .from(teamMembers)
    .innerJoin(users, eq(teamMembers.userId, users.id))
    .where(
      and(eq(teamMembers.teamId, teamId), eq(teamMembers.isActive, true)),
    )
    .orderBy(users.name);

  const unenrolledRoster = allRoster.filter((m) => !enrolledTmIds.has(m.id));

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumbs={[
          { label: 'My Teams', href: '/team' },
          { label: ctx.teamName, href: `/team/${ctx.teamId}` },
          { label: ctx.programName },
          { label: 'Members' },
        ]}
        title="Members"
        subtitle={`${enrolled.length} member${enrolled.length !== 1 ? 's' : ''} enrolled`}
        actions={
          <div className="flex gap-2">
            <EnrollMemberDialog
              programId={programId}
              roster={unenrolledRoster}
            />
            <AddEnrollMemberDialog programId={programId} />
          </div>
        }
      />
      <ProgramMemberList
        members={enrolled}
        depositAmount={program.depositAmount}
      />
    </div>
  );
}
