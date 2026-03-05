import { auth } from '@/lib/auth/config';
import { redirect, notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { teams, programs, holidays } from '@/lib/db/schema';
import { eq, and, gte, lt, asc, desc } from 'drizzle-orm';
import { HolidayList } from '@/components/team/holiday-list';
import { AddHolidayDialog } from '@/components/team/add-holiday-dialog';

export default async function ProgramHolidaysPage({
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
    .select({ id: programs.id, name: programs.name })
    .from(programs)
    .where(and(eq(programs.id, programId), eq(programs.teamId, teamId)))
    .limit(1);

  if (programResults.length === 0) notFound();

  const program = programResults[0];
  const today = new Date().toISOString().split('T')[0];

  // Get upcoming holidays (today and future)
  const upcoming = await db
    .select({
      id: holidays.id,
      date: holidays.date,
      description: holidays.description,
    })
    .from(holidays)
    .where(
      and(eq(holidays.programId, programId), gte(holidays.date, today)),
    )
    .orderBy(asc(holidays.date));

  // Get past holidays
  const past = await db
    .select({
      id: holidays.id,
      date: holidays.date,
      description: holidays.description,
    })
    .from(holidays)
    .where(
      and(eq(holidays.programId, programId), lt(holidays.date, today)),
    )
    .orderBy(desc(holidays.date));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">{program.name} — Holidays</h2>
          <p className="text-sm text-muted-foreground">
            {upcoming.length + past.length} total holiday{upcoming.length + past.length !== 1 ? 's' : ''}
          </p>
        </div>
        <AddHolidayDialog programId={programId} />
      </div>
      <HolidayList upcoming={upcoming} past={past} />
    </div>
  );
}
