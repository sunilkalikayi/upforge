import { verifyProgramOwnership } from '@/lib/auth/verify-ownership';

/**
 * Resolves teamId for the current user given a programId context.
 * Derives teamId from the program and verifies the user owns the team.
 * SUPER_ADMIN bypasses ownership check.
 * Returns null if team cannot be resolved or user is not authorized.
 */
export async function getTeamForUser(
  user: { id: string; role: string },
  programId: string,
): Promise<string | null> {
  return verifyProgramOwnership(user.id, user.role, programId);
}
