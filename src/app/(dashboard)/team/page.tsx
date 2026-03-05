import { auth } from '@/lib/auth/config';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { teams, programs, programMembers, teamMembers } from '@/lib/db/schema';
import { eq, and, count } from 'drizzle-orm';
import { toRupees } from '@/lib/utils';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Plus, Users, Settings, CalendarDays, ClipboardCheck, Wallet, NotebookText } from 'lucide-react';

export default async function TeamDashboard() {
  const session = await auth();
  if (!session?.user) redirect('/login');

  // Check if Team Admin has a team
  const userTeams = await db
    .select()
    .from(teams)
    .where(eq(teams.adminId, session.user.id))
    .limit(1);

  if (userTeams.length === 0) {
    redirect('/team/create');
  }

  const team = userTeams[0];

  // Get all programs for this team
  const teamPrograms = await db
    .select()
    .from(programs)
    .where(and(eq(programs.teamId, team.id), eq(programs.isActive, true)))
    .orderBy(programs.name);

  // Get member counts per program
  const memberCounts = await db
    .select({
      programId: programMembers.programId,
      count: count(),
    })
    .from(programMembers)
    .where(eq(programMembers.isActive, true))
    .groupBy(programMembers.programId);

  const countMap = new Map(
    memberCounts.map((mc) => [mc.programId, Number(mc.count)]),
  );

  // Get total team roster count
  const rosterCount = await db
    .select({ count: count() })
    .from(teamMembers)
    .where(
      and(eq(teamMembers.teamId, team.id), eq(teamMembers.isActive, true)),
    );

  const totalMembers = Number(rosterCount[0]?.count ?? 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">{team.name}</h2>
          <p className="text-sm text-muted-foreground">
            {totalMembers} member{totalMembers !== 1 ? 's' : ''} in roster
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/team/members" className="gap-2">
              <Users className="h-4 w-4" />
              Manage Members
            </Link>
          </Button>
          <Button size="sm" asChild>
            <Link href="/team/programs/create" className="gap-2">
              <Plus className="h-4 w-4" />
              Create Program
            </Link>
          </Button>
        </div>
      </div>

      {teamPrograms.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <p className="mb-4 text-muted-foreground">
              No programs yet. Create your first program to start tracking
              attendance.
            </p>
            <Button asChild>
              <Link href="/team/programs/create" className="gap-2">
                <Plus className="h-4 w-4" />
                Create Program
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {teamPrograms.map((program) => {
            const members = countMap.get(program.id) || 0;
            const durationLabel = `${program.courseDuration} ${program.courseDurationUnit.toLowerCase()}`;
            const paymentActive = program.depositAmount > 0;

            return (
              <Card key={program.id}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-lg">{program.name}</CardTitle>
                    {paymentActive ? (
                      <Badge variant="secondary">
                        {toRupees(program.depositAmount)}
                      </Badge>
                    ) : (
                      <Badge variant="outline">No deposit</Badge>
                    )}
                  </div>
                  <CardDescription>
                    {durationLabel} &middot; Penalty{' '}
                    {toRupees(program.penaltyAmount)} &middot; Cutoff{' '}
                    {program.cutoffTime}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="mb-3 text-sm text-muted-foreground">
                    {members} member{members !== 1 ? 's' : ''} enrolled
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        href={`/team/programs/${program.id}/attendance`}
                        className="gap-1.5"
                      >
                        <ClipboardCheck className="h-3.5 w-3.5" />
                        Attendance
                      </Link>
                    </Button>
                    {paymentActive && (
                      <Button variant="outline" size="sm" asChild>
                        <Link
                          href={`/team/programs/${program.id}/deposits`}
                          className="gap-1.5"
                        >
                          <Wallet className="h-3.5 w-3.5" />
                          Deposits
                        </Link>
                      </Button>
                    )}
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        href={`/team/programs/${program.id}/members`}
                        className="gap-1.5"
                      >
                        <Users className="h-3.5 w-3.5" />
                        Members
                      </Link>
                    </Button>
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        href={`/team/programs/${program.id}/schedule`}
                        className="gap-1.5"
                      >
                        <NotebookText className="h-3.5 w-3.5" />
                        Schedule
                      </Link>
                    </Button>
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        href={`/team/programs/${program.id}/holidays`}
                        className="gap-1.5"
                      >
                        <CalendarDays className="h-3.5 w-3.5" />
                        Holidays
                      </Link>
                    </Button>
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        href={`/team/programs/${program.id}/settings`}
                        className="gap-1.5"
                      >
                        <Settings className="h-3.5 w-3.5" />
                        Settings
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
