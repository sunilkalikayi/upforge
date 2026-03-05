import { auth } from '@/lib/auth/config';
import { redirect, notFound } from 'next/navigation';
import { db } from '@/lib/db';
import {
  teams,
  programs,
  programMembers,
  teamMembers,
  users,
} from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { ProgramMemberList } from '@/components/team/program-member-list';
import { EnrollMemberDialog } from '@/components/team/enroll-member-dialog';
import { AddEnrollMemberDialog } from '@/components/team/add-enroll-member-dialog';

export default async function ProgramMembersPage({
  params,
}: {
  params: Promise<{ programId: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect('/login');

  const { programId } = await params;

  // Get admin's team
  const userTeams = await db
    .select({ id: teams.id })
    .from(teams)
    .where(eq(teams.adminId, session.user.id))
    .limit(1);

  if (userTeams.length === 0) redirect('/team/create');

  const teamId = userTeams[0].id;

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
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">{program.name} — Members</h2>
          <p className="text-sm text-muted-foreground">
            {enrolled.length} member{enrolled.length !== 1 ? 's' : ''} enrolled
          </p>
        </div>
        <div className="flex gap-2">
          <EnrollMemberDialog
            programId={programId}
            roster={unenrolledRoster}
          />
          <AddEnrollMemberDialog programId={programId} />
        </div>
      </div>
      <ProgramMemberList
        members={enrolled}
        depositAmount={program.depositAmount}
      />
    </div>
  );
}
