import { auth } from '@/lib/auth/config';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { teams, teamMembers, users, programMembers } from '@/lib/db/schema';
import { eq, and, count } from 'drizzle-orm';
import { TeamMemberList } from '@/components/team/team-member-list';
import { AddMemberDialog } from '@/components/team/add-member-dialog';
import { PageHeader } from '@/components/page-header';

export default async function TeamMembersPage({
  params,
}: {
  params: Promise<{ teamId: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect('/login');

  const { teamId } = await params;
  const user = session.user as { id: string; role: string };

  // Verify user owns this team (or is SUPER_ADMIN)
  const teamResult = await db
    .select({ id: teams.id, name: teams.name, adminId: teams.adminId })
    .from(teams)
    .where(eq(teams.id, teamId))
    .limit(1);

  if (teamResult.length === 0 || (user.role !== 'SUPER_ADMIN' && teamResult[0].adminId !== user.id)) {
    redirect('/team');
  }

  const team = teamResult[0];

  // Get active team members with user info
  const members = await db
    .select({
      id: teamMembers.id,
      name: users.name,
      email: users.email,
      phone: users.phone,
      joinedAt: teamMembers.joinedAt,
    })
    .from(teamMembers)
    .innerJoin(users, eq(teamMembers.userId, users.id))
    .where(
      and(eq(teamMembers.teamId, teamId), eq(teamMembers.isActive, true)),
    )
    .orderBy(users.name);

  // Get program counts per team member
  const programCounts = await db
    .select({
      teamMemberId: programMembers.teamMemberId,
      count: count(),
    })
    .from(programMembers)
    .where(eq(programMembers.isActive, true))
    .groupBy(programMembers.teamMemberId);

  const countMap = new Map(
    programCounts.map((pc) => [pc.teamMemberId, Number(pc.count)]),
  );

  const membersWithCounts = members.map((m) => ({
    ...m,
    programCount: countMap.get(m.id) || 0,
  }));

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumbs={[
          { label: 'My Teams', href: '/team' },
          { label: team.name, href: `/team/${teamId}` },
          { label: 'Members' },
        ]}
        title="Team Members"
        subtitle={`${membersWithCounts.length} member${membersWithCounts.length !== 1 ? 's' : ''} in ${team.name}`}
        actions={<AddMemberDialog teamId={teamId} />}
      />
      <TeamMemberList members={membersWithCounts} />
    </div>
  );
}
