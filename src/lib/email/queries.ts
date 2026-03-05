import { db } from '@/lib/db';
import {
  users,
  teams,
  programs,
  teamMembers,
  programMembers,
} from '@/lib/db/schema';
import { eq, inArray } from 'drizzle-orm';

export type MemberEmailInfo = {
  email: string;
  memberName: string;
  teamName: string;
  programName: string;
};

/** Get member email info for a single program member (for debit notifications) */
export async function getMemberEmailInfo(
  programMemberId: string,
): Promise<MemberEmailInfo | null> {
  const rows = await db
    .select({
      email: users.email,
      memberName: users.name,
      teamName: teams.name,
      programName: programs.name,
    })
    .from(programMembers)
    .innerJoin(teamMembers, eq(programMembers.teamMemberId, teamMembers.id))
    .innerJoin(users, eq(teamMembers.userId, users.id))
    .innerJoin(programs, eq(programMembers.programId, programs.id))
    .innerJoin(teams, eq(programs.teamId, teams.id))
    .where(eq(programMembers.id, programMemberId))
    .limit(1);

  return rows[0] ?? null;
}

/** Get member email info for multiple program members (for bulk debit notifications) */
export async function getBulkMemberEmailInfo(
  programMemberIds: string[],
): Promise<Map<string, MemberEmailInfo>> {
  if (programMemberIds.length === 0) return new Map();

  const rows = await db
    .select({
      programMemberId: programMembers.id,
      email: users.email,
      memberName: users.name,
      teamName: teams.name,
      programName: programs.name,
    })
    .from(programMembers)
    .innerJoin(teamMembers, eq(programMembers.teamMemberId, teamMembers.id))
    .innerJoin(users, eq(teamMembers.userId, users.id))
    .innerJoin(programs, eq(programMembers.programId, programs.id))
    .innerJoin(teams, eq(programs.teamId, teams.id))
    .where(inArray(programMembers.id, programMemberIds));

  const map = new Map<string, MemberEmailInfo>();
  for (const row of rows) {
    map.set(row.programMemberId, {
      email: row.email,
      memberName: row.memberName,
      teamName: row.teamName,
      programName: row.programName,
    });
  }
  return map;
}
