import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import {
  users,
  teams,
  programs,
  teamMembers,
  programMembers,
  attendance,
  transactions,
  holidays,
} from '@/lib/db/schema';
import { eq, and, gte, lte, inArray } from 'drizzle-orm';
import { sendEmail } from '@/lib/email/send';
import {
  weeklySummaryEmail,
  type WeeklySummaryParams,
} from '@/lib/email/templates/weekly-summary';

function getLastWeekRange(): { start: string; end: string } {
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0=Sun, 1=Mon, ...
  // Last Monday
  const lastMonday = new Date(now);
  lastMonday.setDate(now.getDate() - dayOfWeek - 6);
  // Last Sunday
  const lastSunday = new Date(lastMonday);
  lastSunday.setDate(lastMonday.getDate() + 6);

  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  return { start: fmt(lastMonday), end: fmt(lastSunday) };
}

function countWorkingDays(
  startDate: string,
  endDate: string,
  saturdayHoliday: boolean,
  sundayHoliday: boolean,
  holidayDates: Set<string>,
): number {
  let count = 0;
  const current = new Date(startDate + 'T00:00:00');
  const end = new Date(endDate + 'T00:00:00');

  while (current <= end) {
    const dayOfWeek = current.getDay();
    const dateStr = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}-${String(current.getDate()).padStart(2, '0')}`;

    const isWeekendOff =
      (dayOfWeek === 6 && saturdayHoliday) ||
      (dayOfWeek === 0 && sundayHoliday);
    const isHoliday = holidayDates.has(dateStr);

    if (!isWeekendOff && !isHoliday) {
      count++;
    }
    current.setDate(current.getDate() + 1);
  }
  return count;
}

export async function GET(request: NextRequest) {
  // Validate cron secret
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { start, end } = getLastWeekRange();

  // Get all teams with their admins
  const allTeams = await db
    .select({
      teamId: teams.id,
      teamName: teams.name,
      adminId: teams.adminId,
      adminName: users.name,
      adminEmail: users.email,
    })
    .from(teams)
    .innerJoin(users, eq(teams.adminId, users.id));

  let emailsSent = 0;

  for (const team of allTeams) {
    // Get active programs for this team
    const teamPrograms = await db
      .select({
        id: programs.id,
        name: programs.name,
        depositAmount: programs.depositAmount,
        penaltyAmount: programs.penaltyAmount,
        saturdayHoliday: programs.saturdayHoliday,
        sundayHoliday: programs.sundayHoliday,
      })
      .from(programs)
      .where(and(eq(programs.teamId, team.teamId), eq(programs.isActive, true)));

    if (teamPrograms.length === 0) continue;

    const programSummaries: WeeklySummaryParams['programs'] = [];

    for (const prog of teamPrograms) {
      // Get active program members with user info
      const members = await db
        .select({
          pmId: programMembers.id,
          memberName: users.name,
          currentBalance: programMembers.currentBalance,
        })
        .from(programMembers)
        .innerJoin(
          teamMembers,
          eq(programMembers.teamMemberId, teamMembers.id),
        )
        .innerJoin(users, eq(teamMembers.userId, users.id))
        .where(
          and(
            eq(programMembers.programId, prog.id),
            eq(programMembers.isActive, true),
          ),
        );

      if (members.length === 0) continue;

      const pmIds = members.map((m) => m.pmId);

      // Get attendance records for the week
      const attRecords = await db
        .select({
          programMemberId: attendance.programMemberId,
          status: attendance.status,
        })
        .from(attendance)
        .where(
          and(
            inArray(attendance.programMemberId, pmIds),
            gte(attendance.date, start),
            lte(attendance.date, end),
          ),
        );

      // Get transactions for the week
      const txRecords = await db
        .select({
          programMemberId: transactions.programMemberId,
          type: transactions.type,
          amount: transactions.amount,
        })
        .from(transactions)
        .where(
          and(
            inArray(transactions.programMemberId, pmIds),
            gte(transactions.date, start),
            lte(transactions.date, end),
          ),
        );

      // Get holidays for the week
      const holidayRecords = await db
        .select({ date: holidays.date })
        .from(holidays)
        .where(
          and(
            eq(holidays.programId, prog.id),
            gte(holidays.date, start),
            lte(holidays.date, end),
          ),
        );

      const holidayDates = new Set(holidayRecords.map((h) => h.date));
      const workingDays = countWorkingDays(
        start,
        end,
        prog.saturdayHoliday,
        prog.sundayHoliday,
        holidayDates,
      );

      const paymentActive = prog.depositAmount > 0;

      // Build per-member stats
      let totalPresent = 0;
      let totalAbsent = 0;
      let progTotalPenalties = 0;
      let progTotalDeposits = 0;

      const memberSummaries = members.map((m) => {
        const memberAtt = attRecords.filter(
          (r) => r.programMemberId === m.pmId,
        );
        const daysPresent = memberAtt.filter(
          (r) => r.status === 'PRESENT',
        ).length;
        const daysAbsent = memberAtt.filter(
          (r) => r.status === 'ABSENT',
        ).length;

        const memberTx = txRecords.filter(
          (r) => r.programMemberId === m.pmId,
        );
        const memberPenalties = memberTx
          .filter((r) => r.type === 'DEBIT')
          .reduce((sum, r) => sum + r.amount, 0);
        const memberDeposits = memberTx
          .filter((r) => r.type === 'CREDIT')
          .reduce((sum, r) => sum + r.amount, 0);

        totalPresent += daysPresent;
        totalAbsent += daysAbsent;
        progTotalPenalties += memberPenalties;
        progTotalDeposits += memberDeposits;

        return {
          name: m.memberName,
          daysPresent,
          daysAbsent,
          totalPenalties: memberPenalties,
          currentBalance: m.currentBalance,
        };
      });

      const totalMarked = totalPresent + totalAbsent;
      const attendancePercentage =
        totalMarked > 0 ? Math.round((totalPresent / totalMarked) * 100) : 0;

      programSummaries.push({
        name: prog.name,
        workingDays,
        paymentActive,
        members: memberSummaries,
        attendancePercentage,
        totalPenalties: progTotalPenalties,
        totalDeposits: progTotalDeposits,
      });
    }

    if (programSummaries.length === 0) continue;

    // Send weekly summary email to team admin
    const emailContent = weeklySummaryEmail({
      adminName: team.adminName,
      teamName: team.teamName,
      weekStart: start,
      weekEnd: end,
      programs: programSummaries,
    });

    await sendEmail({ to: team.adminEmail, ...emailContent });
    emailsSent++;
  }

  return NextResponse.json({ success: true, emailsSent });
}
