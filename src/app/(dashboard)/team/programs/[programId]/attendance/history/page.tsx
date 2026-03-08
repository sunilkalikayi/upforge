import { auth } from '@/lib/auth/config';
import { redirect, notFound } from 'next/navigation';
import { db } from '@/lib/db';
import {
  programs,
  programMembers,
  teamMembers,
  users,
  attendance,
  holidays,
} from '@/lib/db/schema';
import { eq, and, gte, lte, sql } from 'drizzle-orm';
import { getTeamForUser } from '@/lib/auth/team-access';
import { getTodayString } from '@/lib/attendance';
import { AttendanceCalendar } from '@/components/team/attendance-calendar';
import { PageHeader } from '@/components/page-header';
import { getProgramContext } from '@/lib/queries/program-context';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ClipboardCheck } from 'lucide-react';

export default async function AttendanceHistoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ programId: string }>;
  searchParams: Promise<{ month?: string; year?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect('/login');

  const { programId } = await params;
  const query = await searchParams;
  const user = session.user as { id: string; role: string };

  const teamId = await getTeamForUser(user, programId);
  if (!teamId) redirect(user.role === 'SUPER_ADMIN' ? '/admin' : '/team/create');

  const ctx = await getProgramContext(programId);
  if (!ctx) redirect('/team');

  // Get program
  const programResults = await db
    .select({
      id: programs.id,
      name: programs.name,
      saturdayHoliday: programs.saturdayHoliday,
      sundayHoliday: programs.sundayHoliday,
      cutoffTime: programs.cutoffTime,
    })
    .from(programs)
    .where(and(eq(programs.id, programId), eq(programs.teamId, teamId)))
    .limit(1);

  if (programResults.length === 0) notFound();

  const program = programResults[0];
  const today = getTodayString();

  // Determine which month to show
  const now = new Date();
  const month = query.month ? parseInt(query.month, 10) : now.getMonth() + 1;
  const year = query.year ? parseInt(query.year, 10) : now.getFullYear();

  // Calculate month range
  const firstDay = `${year}-${String(month).padStart(2, '0')}-01`;
  const lastDay = new Date(year, month, 0); // last day of month
  const lastDayStr = `${year}-${String(month).padStart(2, '0')}-${String(lastDay.getDate()).padStart(2, '0')}`;

  // Fetch attendance records for this month grouped by date
  const attendanceRecords = await db
    .select({
      date: attendance.date,
      status: attendance.status,
      programMemberId: attendance.programMemberId,
    })
    .from(attendance)
    .innerJoin(
      programMembers,
      eq(attendance.programMemberId, programMembers.id),
    )
    .where(
      and(
        eq(programMembers.programId, programId),
        eq(programMembers.isActive, true),
        gte(attendance.date, firstDay),
        lte(attendance.date, lastDayStr),
      ),
    );

  // Group by date
  const dailySummary: Record<string, { present: number; absent: number }> = {};
  for (const record of attendanceRecords) {
    if (!dailySummary[record.date]) {
      dailySummary[record.date] = { present: 0, absent: 0 };
    }
    if (record.status === 'PRESENT') {
      dailySummary[record.date].present++;
    } else {
      dailySummary[record.date].absent++;
    }
  }

  // Fetch holidays for this month
  const monthHolidays = await db
    .select({
      date: holidays.date,
      description: holidays.description,
    })
    .from(holidays)
    .where(
      and(
        eq(holidays.programId, programId),
        gte(holidays.date, firstDay),
        lte(holidays.date, lastDayStr),
      ),
    );

  const holidayMap: Record<string, string> = {};
  for (const h of monthHolidays) {
    holidayMap[h.date] = h.description || 'Holiday';
  }

  // Get total active member count for context
  const memberCountResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(programMembers)
    .where(
      and(
        eq(programMembers.programId, programId),
        eq(programMembers.isActive, true),
      ),
    );
  const totalMembers = Number(memberCountResult[0]?.count ?? 0);

  // Fetch detail data for past days (member-level attendance)
  const detailRecords = await db
    .select({
      date: attendance.date,
      memberName: users.name,
      status: attendance.status,
    })
    .from(attendance)
    .innerJoin(
      programMembers,
      eq(attendance.programMemberId, programMembers.id),
    )
    .innerJoin(teamMembers, eq(programMembers.teamMemberId, teamMembers.id))
    .innerJoin(users, eq(teamMembers.userId, users.id))
    .where(
      and(
        eq(programMembers.programId, programId),
        gte(attendance.date, firstDay),
        lte(attendance.date, lastDayStr),
      ),
    )
    .orderBy(users.name);

  // Group detail records by date
  const detailsByDate: Record<
    string,
    Array<{ memberName: string; status: string }>
  > = {};
  for (const r of detailRecords) {
    if (!detailsByDate[r.date]) {
      detailsByDate[r.date] = [];
    }
    detailsByDate[r.date].push({
      memberName: r.memberName,
      status: r.status,
    });
  }

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumbs={[
          { label: 'My Teams', href: '/team' },
          { label: ctx.teamName, href: `/team/${ctx.teamId}` },
          { label: ctx.programName },
          { label: 'Attendance History' },
        ]}
        title="Attendance History"
        subtitle={`${totalMembers} member${totalMembers !== 1 ? 's' : ''} enrolled`}
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link
              href={`/team/programs/${programId}/attendance`}
              className="gap-1.5"
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              Today
            </Link>
          </Button>
        }
      />
      <AttendanceCalendar
        month={month}
        year={year}
        today={today}
        dailySummary={dailySummary}
        holidayMap={holidayMap}
        saturdayHoliday={program.saturdayHoliday}
        sundayHoliday={program.sundayHoliday}
        cutoffTime={program.cutoffTime}
        totalMembers={totalMembers}
        programId={programId}
        detailsByDate={detailsByDate}
      />
    </div>
  );
}
