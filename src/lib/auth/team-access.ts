import { db } from '@/lib/db';
import { teams, programs } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

/**
 * Resolves teamId for the current user given a programId context.
 * - SUPER_ADMIN: derives teamId from the program
 * - TEAM_ADMIN: finds team where adminId = user.id
 * Returns null if team cannot be resolved.
 */
export async function getTeamForUser(
  user: { id: string; role: string },
  programId: string,
): Promise<string | null> {
  if (user.role === 'SUPER_ADMIN') {
    const prog = await db
      .select({ teamId: programs.teamId })
      .from(programs)
      .where(eq(programs.id, programId))
      .limit(1);
    return prog.length > 0 ? prog[0].teamId : null;
  }

  const userTeams = await db
    .select({ id: teams.id })
    .from(teams)
    .where(eq(teams.adminId, user.id))
    .limit(1);
  return userTeams.length > 0 ? userTeams[0].id : null;
}
