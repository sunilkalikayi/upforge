import { auth } from '@/lib/auth/config';
import { redirect, notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { programs, schedules, scheduleItems } from '@/lib/db/schema';
import { eq, and, gte, lte, asc, inArray } from 'drizzle-orm';
import { getTeamForUser } from '@/lib/auth/team-access';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { AddScheduleDialog } from '@/components/team/add-schedule-dialog';
import { ScheduleList } from '@/components/team/schedule-list';
import { PageHeader } from '@/components/page-header';
import { getProgramContext } from '@/lib/queries/program-context';

function getMonthRange(monthStr?: string) {
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth();

  if (monthStr && /^\d{4}-\d{2}$/.test(monthStr)) {
    const [y, m] = monthStr.split('-').map(Number);
    year = y;
    month = m - 1;
  }

  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);

  const startDate = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const endDate = `${lastDay.getFullYear()}-${String(lastDay.getMonth() + 1).padStart(2, '0')}-${String(lastDay.getDate()).padStart(2, '0')}`;

  const label = firstDay.toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const prevMonth = new Date(year, month - 1, 1);
  const nextMonth = new Date(year, month + 1, 1);
  const prevStr = `${prevMonth.getFullYear()}-${String(prevMonth.getMonth() + 1).padStart(2, '0')}`;
  const nextStr = `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, '0')}`;

  return { startDate, endDate, label, prevStr, nextStr };
}

export default async function SchedulePage({
  params,
  searchParams,
}: {
  params: Promise<{ programId: string }>;
  searchParams: Promise<{ month?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect('/login');

  const { programId } = await params;
  const { month } = await searchParams;
  const user = session.user as { id: string; role: string };

  const teamId = await getTeamForUser(user, programId);
  if (!teamId) redirect(user.role === 'SUPER_ADMIN' ? '/admin' : '/team/create');

  const ctx = await getProgramContext(programId);
  if (!ctx) redirect('/team');

  const programResults = await db
    .select({ id: programs.id, name: programs.name })
    .from(programs)
    .where(and(eq(programs.id, programId), eq(programs.teamId, teamId)))
    .limit(1);

  if (programResults.length === 0) notFound();

  const program = programResults[0];
  const { startDate, endDate, label, prevStr, nextStr } =
    getMonthRange(month);

  // Fetch schedules for the month
  const monthSchedules = await db
    .select({
      id: schedules.id,
      date: schedules.date,
      title: schedules.title,
      description: schedules.description,
    })
    .from(schedules)
    .where(
      and(
        eq(schedules.programId, programId),
        gte(schedules.date, startDate),
        lte(schedules.date, endDate),
      ),
    )
    .orderBy(asc(schedules.date));

  // Fetch items for these schedules
  const scheduleIds = monthSchedules.map((s) => s.id);
  const itemsBySchedule: Record<
    string,
    { id: string; title: string; sortOrder: number }[]
  > = {};

  if (scheduleIds.length > 0) {
    const allItems = await db
      .select({
        id: scheduleItems.id,
        scheduleId: scheduleItems.scheduleId,
        title: scheduleItems.title,
        sortOrder: scheduleItems.sortOrder,
      })
      .from(scheduleItems)
      .where(inArray(scheduleItems.scheduleId, scheduleIds))
      .orderBy(asc(scheduleItems.sortOrder));

    for (const item of allItems) {
      if (!itemsBySchedule[item.scheduleId]) {
        itemsBySchedule[item.scheduleId] = [];
      }
      itemsBySchedule[item.scheduleId].push({
        id: item.id,
        title: item.title,
        sortOrder: item.sortOrder,
      });
    }
  }

  const entries = monthSchedules.map((s) => ({
    id: s.id,
    date: s.date,
    title: s.title,
    description: s.description,
    items: itemsBySchedule[s.id] || [],
  }));

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumbs={[
          { label: 'My Teams', href: '/team' },
          { label: ctx.teamName, href: `/team/${ctx.teamId}` },
          { label: ctx.programName },
          { label: 'Schedule' },
        ]}
        title="Schedule"
        subtitle={`${entries.length} entr${entries.length === 1 ? 'y' : 'ies'} in ${label}`}
        actions={<AddScheduleDialog programId={programId} />}
      />

      <div className="flex items-center justify-center gap-4">
        <Button variant="outline" size="icon" aria-label="Previous month" asChild>
          <Link
            href={`/team/programs/${programId}/schedule?month=${prevStr}`}
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
        </Button>
        <span className="min-w-[160px] text-center font-medium">{label}</span>
        <Button variant="outline" size="icon" aria-label="Next month" asChild>
          <Link
            href={`/team/programs/${programId}/schedule?month=${nextStr}`}
          >
            <ChevronRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>

      <ScheduleList entries={entries} programId={programId} />
    </div>
  );
}
