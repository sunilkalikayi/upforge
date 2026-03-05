import { auth } from '@/lib/auth/config';
import { redirect, notFound } from 'next/navigation';
import { db } from '@/lib/db';
import {
  teams,
  programs,
  programMembers,
  teamMembers,
  users,
  attendance,
} from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { getTodayString, isBeforeCutoff, checkHolidayStatus } from '@/lib/attendance';
import { autoMarkAbsent } from '@/actions/attendance';
import { AttendanceMarker } from '@/components/team/attendance-marker';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { History } from 'lucide-react';

export default async function AttendancePage({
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
    .select({
      id: programs.id,
      name: programs.name,
      penaltyAmount: programs.penaltyAmount,
      depositAmount: programs.depositAmount,
      cutoffTime: programs.cutoffTime,
    })
    .from(programs)
    .where(and(eq(programs.id, programId), eq(programs.teamId, teamId)))
    .limit(1);

  if (programResults.length === 0) notFound();

  const program = programResults[0];
  const today = getTodayString();

  // Check holiday status
  const holidayStatus = await checkHolidayStatus(programId, today);

  // Check cutoff
  const beforeCutoff = isBeforeCutoff(program.cutoffTime);

  // Auto-mark absent if after cutoff on a working day (lazy evaluation — ATT-05)
  if (!beforeCutoff && !holidayStatus.isHoliday) {
    await autoMarkAbsent(programId);
  }

  // Fetch all active program members with their attendance for today
  const members = await db
    .select({
      programMemberId: programMembers.id,
      memberName: users.name,
      memberEmail: users.email,
      currentBalance: programMembers.currentBalance,
      attendanceId: attendance.id,
      attendanceStatus: attendance.status,
    })
    .from(programMembers)
    .innerJoin(teamMembers, eq(programMembers.teamMemberId, teamMembers.id))
    .innerJoin(users, eq(teamMembers.userId, users.id))
    .leftJoin(
      attendance,
      and(
        eq(attendance.programMemberId, programMembers.id),
        eq(attendance.date, today),
      ),
    )
    .where(
      and(
        eq(programMembers.programId, programId),
        eq(programMembers.isActive, true),
      ),
    )
    .orderBy(users.name);

  const memberRows = members.map((m) => ({
    programMemberId: m.programMemberId,
    memberName: m.memberName,
    memberEmail: m.memberEmail,
    currentBalance: m.currentBalance,
    status: (m.attendanceStatus as 'PRESENT' | 'ABSENT') || null,
  }));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">{program.name} — Attendance</h2>
          <p className="text-sm text-muted-foreground">
            {today} &middot; Cutoff {program.cutoffTime}
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link
            href={`/team/programs/${programId}/attendance/history`}
            className="gap-1.5"
          >
            <History className="h-3.5 w-3.5" />
            History
          </Link>
        </Button>
      </div>
      <AttendanceMarker
        members={memberRows}
        programId={programId}
        depositAmount={program.depositAmount}
        penaltyAmount={program.penaltyAmount}
        cutoffTime={program.cutoffTime}
        isHoliday={holidayStatus.isHoliday}
        holidayReason={holidayStatus.reason}
        isAfterCutoff={!beforeCutoff}
      />
    </div>
  );
}
