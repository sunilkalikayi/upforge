import { auth } from '@/lib/auth/config';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { teams, teamMembers, users, programMembers } from '@/lib/db/schema';
import { eq, and, count } from 'drizzle-orm';
import { TeamMemberList } from '@/components/team/team-member-list';
import { AddMemberDialog } from '@/components/team/add-member-dialog';

export default async function TeamMembersPage() {
  const session = await auth();
  if (!session?.user) redirect('/login');

  const userTeams = await db
    .select({ id: teams.id, name: teams.name })
    .from(teams)
    .where(eq(teams.adminId, session.user.id))
    .limit(1);

  if (userTeams.length === 0) {
    redirect('/team/create');
  }

  const teamId = userTeams[0].id;

  // Get active team members with user info and program enrollment count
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
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Team Members</h2>
          <p className="text-sm text-muted-foreground">
            {membersWithCounts.length} member{membersWithCounts.length !== 1 ? 's' : ''} in {userTeams[0].name}
          </p>
        </div>
        <AddMemberDialog />
      </div>
      <TeamMemberList members={membersWithCounts} />
    </div>
  );
}
