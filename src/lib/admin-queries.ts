import { db } from '@/lib/db';
import {
  teams,
  programs,
  teamMembers,
  programMembers,
  users,
  attendance,
  transactions,
} from '@/lib/db/schema';
import { eq, and, count, sum, sql, desc, countDistinct } from 'drizzle-orm';
import { getTodayString } from '@/lib/attendance';

export type PlatformOverview = {
  totalTeams: number;
  totalPrograms: number;
  totalMembers: number;
  teamsActiveToday: number;
  penaltiesToday: number;
};

export async function getPlatformOverview(): Promise<PlatformOverview> {
  const today = getTodayString();

  const [teamCount, programCount, memberCount, activeToday, penaltyToday] =
    await Promise.all([
      db.select({ count: count() }).from(teams),
      db
        .select({ count: count() })
        .from(programs)
        .where(eq(programs.isActive, true)),
      db
        .select({ count: countDistinct(teamMembers.userId) })
        .from(teamMembers)
        .where(eq(teamMembers.isActive, true)),
      db
        .select({ count: countDistinct(programs.teamId) })
        .from(attendance)
        .innerJoin(
          programMembers,
          eq(attendance.programMemberId, programMembers.id),
        )
        .innerJoin(programs, eq(programMembers.programId, programs.id))
        .where(eq(attendance.date, today)),
      db
        .select({ total: sum(transactions.amount) })
        .from(transactions)
        .where(
          and(eq(transactions.type, 'DEBIT'), eq(transactions.date, today)),
        ),
    ]);

  return {
    totalTeams: Number(teamCount[0]?.count ?? 0),
    totalPrograms: Number(programCount[0]?.count ?? 0),
    totalMembers: Number(memberCount[0]?.count ?? 0),
    teamsActiveToday: Number(activeToday[0]?.count ?? 0),
    penaltiesToday: Number(penaltyToday[0]?.total ?? 0),
  };
}

export type TeamWithStats = {
  id: string;
  name: string;
  adminName: string;
  programCount: number;
  memberCount: number;
  hasPaymentActive: boolean;
  createdAt: Date | null;
};

export async function getAllTeamsWithStats(): Promise<TeamWithStats[]> {
  const allTeams = await db
    .select({
      id: teams.id,
      name: teams.name,
      adminName: users.name,
      createdAt: teams.createdAt,
    })
    .from(teams)
    .innerJoin(users, eq(teams.adminId, users.id))
    .orderBy(teams.name);

  if (allTeams.length === 0) return [];

  const teamIds = allTeams.map((t) => t.id);

  // Program counts + payment status per team
  const programStats = await db
    .select({
      teamId: programs.teamId,
      count: count(),
      maxDeposit: sql<number>`max(${programs.depositAmount})`,
    })
    .from(programs)
    .where(eq(programs.isActive, true))
    .groupBy(programs.teamId);

  const programMap = new Map(
    programStats.map((p) => [
      p.teamId,
      { count: Number(p.count), hasPayment: Number(p.maxDeposit) > 0 },
    ]),
  );

  // Member counts per team
  const memberStats = await db
    .select({
      teamId: teamMembers.teamId,
      count: count(),
    })
    .from(teamMembers)
    .where(eq(teamMembers.isActive, true))
    .groupBy(teamMembers.teamId);

  const memberMap = new Map(
    memberStats.map((m) => [m.teamId, Number(m.count)]),
  );

  return allTeams.map((t) => ({
    id: t.id,
    name: t.name,
    adminName: t.adminName,
    programCount: programMap.get(t.id)?.count ?? 0,
    memberCount: memberMap.get(t.id) ?? 0,
    hasPaymentActive: programMap.get(t.id)?.hasPayment ?? false,
    createdAt: t.createdAt,
  }));
}

export type RecentTransaction = {
  id: string;
  date: string;
  teamName: string;
  programName: string;
  memberName: string;
  type: string;
  amount: number;
  balanceAfter: number;
};

export async function getRecentTransactions(
  limit = 20,
): Promise<RecentTransaction[]> {
  const rows = await db
    .select({
      id: transactions.id,
      date: transactions.date,
      teamName: teams.name,
      programName: programs.name,
      memberName: users.name,
      type: transactions.type,
      amount: transactions.amount,
      balanceAfter: transactions.balanceAfter,
    })
    .from(transactions)
    .innerJoin(
      programMembers,
      eq(transactions.programMemberId, programMembers.id),
    )
    .innerJoin(programs, eq(programMembers.programId, programs.id))
    .innerJoin(teams, eq(programs.teamId, teams.id))
    .innerJoin(teamMembers, eq(programMembers.teamMemberId, teamMembers.id))
    .innerJoin(users, eq(teamMembers.userId, users.id))
    .orderBy(desc(transactions.createdAt))
    .limit(limit);

  return rows;
}

export type RecentAttendanceRecord = {
  id: string;
  date: string;
  teamName: string;
  programName: string;
  memberName: string;
  status: string;
};

export async function getRecentAttendance(
  limit = 10,
): Promise<RecentAttendanceRecord[]> {
  const rows = await db
    .select({
      id: attendance.id,
      date: attendance.date,
      teamName: teams.name,
      programName: programs.name,
      memberName: users.name,
      status: attendance.status,
    })
    .from(attendance)
    .innerJoin(
      programMembers,
      eq(attendance.programMemberId, programMembers.id),
    )
    .innerJoin(programs, eq(programMembers.programId, programs.id))
    .innerJoin(teams, eq(programs.teamId, teams.id))
    .innerJoin(teamMembers, eq(programMembers.teamMemberId, teamMembers.id))
    .innerJoin(users, eq(teamMembers.userId, users.id))
    .orderBy(desc(attendance.createdAt))
    .limit(limit);

  return rows;
}
