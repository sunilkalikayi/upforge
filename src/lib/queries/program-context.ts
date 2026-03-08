import { db } from '@/lib/db';
import { programs, teams } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

export type ProgramContext = {
  programId: string;
  programName: string;
  teamId: string;
  teamName: string;
};

export async function getProgramContext(
  programId: string,
): Promise<ProgramContext | null> {
  const result = await db
    .select({
      programId: programs.id,
      programName: programs.name,
      teamId: teams.id,
      teamName: teams.name,
    })
    .from(programs)
    .innerJoin(teams, eq(programs.teamId, teams.id))
    .where(eq(programs.id, programId))
    .limit(1);

  return result.length > 0 ? result[0] : null;
}
