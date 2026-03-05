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
  schedules,
  scheduleItems,
} from '@/lib/db/schema';
import { eq, and, gte, lte, asc, desc } from 'drizzle-orm';
import { checkHolidayStatus } from '@/lib/attendance';

export type MemberEnrollment = {
  programMemberId: string;
  programId: string;
  programName: string;
  teamId: string;
  teamName: string;
  adminName: string;
  depositAmount: number;
  penaltyAmount: number;
  cutoffTime: string;
  saturdayHoliday: boolean;
  sundayHoliday: boolean;
  currentBalance: number;
  totalReceived: number;
};

/** Get all active enrollments for a member user */
export async function getMemberEnrollments(
  userId: string,
): Promise<MemberEnrollment[]> {
  const rows = await db
    .select({
      programMemberId: programMembers.id,
      programId: programs.id,
      programName: programs.name,
      teamId: teams.id,
      teamName: teams.name,
      adminName: users.name,
      depositAmount: programs.depositAmount,
      penaltyAmount: programs.penaltyAmount,
      cutoffTime: programs.cutoffTime,
      saturdayHoliday: programs.saturdayHoliday,
      sundayHoliday: programs.sundayHoliday,
      currentBalance: programMembers.currentBalance,
      totalReceived: programMembers.totalReceived,
    })
    .from(programMembers)
    .innerJoin(teamMembers, eq(programMembers.teamMemberId, teamMembers.id))
    .innerJoin(programs, eq(programMembers.programId, programs.id))
    .innerJoin(teams, eq(programs.teamId, teams.id))
    .innerJoin(users, eq(teams.adminId, users.id))
    .where(
      and(
        eq(teamMembers.userId, userId),
        eq(teamMembers.isActive, true),
        eq(programMembers.isActive, true),
        eq(programs.isActive, true),
      ),
    )
    .orderBy(asc(teams.name), asc(programs.name));

  return rows;
}

export type TodayStatus = {
  attendanceStatus: 'PRESENT' | 'ABSENT' | null;
  isHoliday: boolean;
  holidayReason?: string;
  schedule: {
    title: string;
    description: string | null;
    items: { title: string; sortOrder: number }[];
  } | null;
};

/** Get today's status for a member in a specific program */
export async function getMemberTodayStatus(
  programMemberId: string,
  programId: string,
  today: string,
): Promise<TodayStatus> {
  // Check attendance
  const att = await db
    .select({ status: attendance.status })
    .from(attendance)
    .where(
      and(
        eq(attendance.programMemberId, programMemberId),
        eq(attendance.date, today),
      ),
    )
    .limit(1);

  const attendanceStatus = att.length > 0
    ? (att[0].status as 'PRESENT' | 'ABSENT')
    : null;

  // Check holiday
  const holidayStatus = await checkHolidayStatus(programId, today);

  // Check today's schedule
  const sched = await db
    .select({
      id: schedules.id,
      title: schedules.title,
      description: schedules.description,
    })
    .from(schedules)
    .where(and(eq(schedules.programId, programId), eq(schedules.date, today)))
    .limit(1);

  let schedule: TodayStatus['schedule'] = null;
  if (sched.length > 0) {
    const items = await db
      .select({
        title: scheduleItems.title,
        sortOrder: scheduleItems.sortOrder,
      })
      .from(scheduleItems)
      .where(eq(scheduleItems.scheduleId, sched[0].id))
      .orderBy(asc(scheduleItems.sortOrder));

    schedule = {
      title: sched[0].title,
      description: sched[0].description,
      items,
    };
  }

  return {
    attendanceStatus,
    isHoliday: holidayStatus.isHoliday,
    holidayReason: holidayStatus.reason,
    schedule,
  };
}

export type MonthAttendance = {
  records: Record<string, 'PRESENT' | 'ABSENT'>;
  holidayMap: Record<string, string>;
  stats: {
    present: number;
    absent: number;
    holidays: number;
    percentage: number;
  };
};

/** Get attendance data for a member in a specific month */
export async function getMemberMonthAttendance(
  programMemberId: string,
  programId: string,
  month: number,
  year: number,
): Promise<MonthAttendance> {
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const lastDay = new Date(year, month, 0);
  const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay.getDate()).padStart(2, '0')}`;

  // Get attendance records
  const attRows = await db
    .select({
      date: attendance.date,
      status: attendance.status,
    })
    .from(attendance)
    .where(
      and(
        eq(attendance.programMemberId, programMemberId),
        gte(attendance.date, startDate),
        lte(attendance.date, endDate),
      ),
    );

  const records: Record<string, 'PRESENT' | 'ABSENT'> = {};
  let present = 0;
  let absent = 0;
  for (const row of attRows) {
    records[row.date] = row.status as 'PRESENT' | 'ABSENT';
    if (row.status === 'PRESENT') present++;
    else absent++;
  }

  // Get holidays
  const holidayRows = await db
    .select({
      date: holidays.date,
      description: holidays.description,
    })
    .from(holidays)
    .where(
      and(
        eq(holidays.programId, programId),
        gte(holidays.date, startDate),
        lte(holidays.date, endDate),
      ),
    );

  const holidayMap: Record<string, string> = {};
  for (const row of holidayRows) {
    holidayMap[row.date] = row.description || 'Holiday';
  }

  const total = present + absent;
  const percentage = total > 0 ? Math.round((present / total) * 100) : 0;

  return {
    records,
    holidayMap,
    stats: { present, absent, holidays: holidayRows.length, percentage },
  };
}

export type MemberTransaction = {
  id: string;
  type: string;
  amount: number;
  balanceAfter: number;
  description: string | null;
  date: string;
};

/** Get all transactions for a member in a program */
export async function getMemberTransactions(
  programMemberId: string,
): Promise<MemberTransaction[]> {
  return db
    .select({
      id: transactions.id,
      type: transactions.type,
      amount: transactions.amount,
      balanceAfter: transactions.balanceAfter,
      description: transactions.description,
      date: transactions.date,
    })
    .from(transactions)
    .where(eq(transactions.programMemberId, programMemberId))
    .orderBy(desc(transactions.date), desc(transactions.createdAt));
}
