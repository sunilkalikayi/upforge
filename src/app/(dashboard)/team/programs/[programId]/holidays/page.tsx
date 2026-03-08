import { auth } from '@/lib/auth/config';
import { redirect, notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { programs, holidays } from '@/lib/db/schema';
import { eq, and, gte, lt, asc, desc } from 'drizzle-orm';
import { getTeamForUser } from '@/lib/auth/team-access';
import { HolidayList } from '@/components/team/holiday-list';
import { AddHolidayDialog } from '@/components/team/add-holiday-dialog';
import { PageHeader } from '@/components/page-header';
import { getProgramContext } from '@/lib/queries/program-context';

export default async function ProgramHolidaysPage({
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
      <PageHeader
        breadcrumbs={[
          { label: 'My Teams', href: '/team' },
          { label: ctx.teamName, href: `/team/${ctx.teamId}` },
          { label: ctx.programName },
          { label: 'Holidays' },
        ]}
        title="Holidays"
        subtitle={`${upcoming.length + past.length} total holiday${upcoming.length + past.length !== 1 ? 's' : ''}`}
        actions={<AddHolidayDialog programId={programId} />}
      />
      <HolidayList upcoming={upcoming} past={past} />
    </div>
  );
}
