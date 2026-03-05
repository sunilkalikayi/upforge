import { auth } from '@/lib/auth/config';
import { redirect, notFound } from 'next/navigation';
import { db } from '@/lib/db';
import {
  teams,
  programs,
  programMembers,
  users,
} from '@/lib/db/schema';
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
import {
  ClipboardCheck,
  Wallet,
  Users as UsersIcon,
  NotebookText,
  CalendarDays,
  Settings,
  ArrowLeft,
} from 'lucide-react';

export default async function AdminTeamDrilldown({
  params,
}: {
  params: Promise<{ teamId: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect('/login');

  const user = session.user as { id: string; role: string };
  if (user.role !== 'SUPER_ADMIN') redirect('/login');

  const { teamId } = await params;

  // Get team with admin name
  const teamResults = await db
    .select({
      id: teams.id,
      name: teams.name,
      adminName: users.name,
    })
    .from(teams)
    .innerJoin(users, eq(teams.adminId, users.id))
    .where(eq(teams.id, teamId))
    .limit(1);

  if (teamResults.length === 0) notFound();

  const team = teamResults[0];

  // Get active programs for this team
  const teamPrograms = await db
    .select()
    .from(programs)
    .where(and(eq(programs.teamId, teamId), eq(programs.isActive, true)))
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <Button variant="ghost" size="icon" aria-label="Back to dashboard" asChild>
              <Link href="/admin">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <h2 className="text-2xl font-bold">{team.name}</h2>
          </div>
          <p className="ml-10 text-sm text-muted-foreground">
            Admin: {team.adminName}
          </p>
        </div>
      </div>

      {teamPrograms.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <p className="text-muted-foreground">
              This team has no active programs.
            </p>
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
                        <UsersIcon className="h-3.5 w-3.5" />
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
