import { auth } from '@/lib/auth/config';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { teams, programs, teamMembers } from '@/lib/db/schema';
import { eq, and, count } from 'drizzle-orm';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Plus, Users, FolderOpen, ChevronRight } from 'lucide-react';

export default async function TeamsListPage() {
  const session = await auth();
  if (!session?.user) redirect('/login');

  const userTeams = await db
    .select()
    .from(teams)
    .where(eq(teams.adminId, session.user.id))
    .orderBy(teams.name);

  // Get program counts per team
  const programCounts = await db
    .select({
      teamId: programs.teamId,
      count: count(),
    })
    .from(programs)
    .where(eq(programs.isActive, true))
    .groupBy(programs.teamId);

  const programCountMap = new Map(
    programCounts.map((pc) => [pc.teamId, Number(pc.count)]),
  );

  // Get member counts per team
  const memberCounts = await db
    .select({
      teamId: teamMembers.teamId,
      count: count(),
    })
    .from(teamMembers)
    .where(eq(teamMembers.isActive, true))
    .groupBy(teamMembers.teamId);

  const memberCountMap = new Map(
    memberCounts.map((mc) => [mc.teamId, Number(mc.count)]),
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">My Teams</h2>
          <p className="text-sm text-muted-foreground">
            {userTeams.length} team{userTeams.length !== 1 ? 's' : ''}
          </p>
        </div>
        <Button size="sm" asChild>
          <Link href="/team/create" className="gap-2">
            <Plus className="h-4 w-4" />
            Create Team
          </Link>
        </Button>
      </div>

      {userTeams.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <p className="mb-4 text-muted-foreground">
              You haven&apos;t created any teams yet. Create your first team to
              get started.
            </p>
            <Button asChild>
              <Link href="/team/create" className="gap-2">
                <Plus className="h-4 w-4" />
                Create Team
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {userTeams.map((team) => {
            const programCount = programCountMap.get(team.id) || 0;
            const memberCount = memberCountMap.get(team.id) || 0;

            return (
              <Link key={team.id} href={`/team/${team.id}`}>
                <Card className="transition-all hover:border-primary hover:shadow-md">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg">{team.name}</CardTitle>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <CardDescription>
                      Created{' '}
                      {(team.createdAt ? new Date(team.createdAt) : new Date()).toLocaleDateString('en-IN', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex gap-4 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1.5">
                        <FolderOpen className="h-4 w-4" />
                        {programCount} program{programCount !== 1 ? 's' : ''}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Users className="h-4 w-4" />
                        {memberCount} member{memberCount !== 1 ? 's' : ''}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
