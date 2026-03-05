import postgres from 'postgres';
import bcrypt from 'bcryptjs';

const TEST_DB_URL =
  'postgresql://postgres:postgres@127.0.0.1:54332/postgres';

export function getTestDb() {
  return postgres(TEST_DB_URL, { prepare: false });
}

/** Delete all test data for users whose email starts with the given prefix */
export async function cleanupByEmailPrefix(prefix: string) {
  const sql = getTestDb();
  try {
    const users = await sql`
      SELECT id FROM users WHERE email LIKE ${prefix + '%'}
    `;
    if (users.length === 0) return;

    const ids = users.map((u) => u.id);

    // Get team IDs owned by these users
    const teams = await sql`
      SELECT id FROM teams WHERE admin_id = ANY(${ids})
    `;
    const teamIds = teams.map((t) => t.id);

    if (teamIds.length > 0) {
      // Get program IDs for these teams
      const programs = await sql`
        SELECT id FROM programs WHERE team_id = ANY(${teamIds})
      `;
      const programIds = programs.map((p) => p.id);

      if (programIds.length > 0) {
        // Clean program-related data
        await sql`DELETE FROM holidays WHERE program_id = ANY(${programIds})`;

        const programMembers = await sql`
          SELECT id FROM program_members WHERE program_id = ANY(${programIds})
        `;
        const pmIds = programMembers.map((pm) => pm.id);

        if (pmIds.length > 0) {
          await sql`DELETE FROM transactions WHERE program_member_id = ANY(${pmIds})`;
          await sql`DELETE FROM attendance WHERE program_member_id = ANY(${pmIds})`;
        }

        await sql`DELETE FROM program_members WHERE program_id = ANY(${programIds})`;
        await sql`DELETE FROM programs WHERE team_id = ANY(${teamIds})`;
      }

      // Clean team members
      await sql`DELETE FROM team_members WHERE team_id = ANY(${teamIds})`;
      await sql`DELETE FROM teams WHERE admin_id = ANY(${ids})`;
    }

    // Also clean team_members where these users are members (not admins)
    await sql`DELETE FROM team_members WHERE user_id = ANY(${ids})`;

    // Delete the users
    await sql`DELETE FROM users WHERE id = ANY(${ids})`;
  } finally {
    await sql.end();
  }
}

/** Seed a user directly in the database */
export async function seedUser(
  name: string,
  email: string,
  password: string,
  role: 'TEAM_ADMIN' | 'MEMBER' | 'SUPER_ADMIN',
): Promise<string> {
  const sql = getTestDb();
  try {
    const hashed = await bcrypt.hash(password, 12);
    const result = await sql`
      INSERT INTO users (id, email, password, name, role)
      VALUES (gen_random_uuid(), ${email.toLowerCase()}, ${hashed}, ${name}, ${role})
      ON CONFLICT (email) DO UPDATE SET password = ${hashed}
      RETURNING id
    `;
    return result[0].id;
  } finally {
    await sql.end();
  }
}

/** Get a program ID by team name and program name */
export async function getProgramId(
  teamName: string,
  programName: string,
): Promise<string | null> {
  const sql = getTestDb();
  try {
    const result = await sql`
      SELECT p.id FROM programs p
      JOIN teams t ON p.team_id = t.id
      WHERE t.name = ${teamName} AND p.name = ${programName}
    `;
    return result[0]?.id ?? null;
  } finally {
    await sql.end();
  }
}

/** Clean up holidays for a specific program */
export async function cleanupHolidays(programId: string) {
  const sql = getTestDb();
  try {
    await sql`DELETE FROM holidays WHERE program_id = ${programId}`;
  } finally {
    await sql.end();
  }
}
