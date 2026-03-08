import { db } from '@/lib/db';
import { teams, programs } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

/**
 * Verify that a user owns the team that a program belongs to.
 * SUPER_ADMIN bypasses the ownership check.
 * Returns the teamId if authorized, null otherwise.
 */
export async function verifyProgramOwnership(
  userId: string,
  role: string,
  programId: string,
): Promise<string | null> {
  const program = await db
    .select({ teamId: programs.teamId })
    .from(programs)
    .where(eq(programs.id, programId))
    .limit(1);

  if (program.length === 0) return null;

  const teamId = program[0].teamId;

  if (role === 'SUPER_ADMIN') return teamId;

  const teamResult = await db
    .select({ adminId: teams.adminId })
    .from(teams)
    .where(eq(teams.id, teamId))
    .limit(1);

  if (teamResult.length === 0 || teamResult[0].adminId !== userId) return null;

  return teamId;
}
