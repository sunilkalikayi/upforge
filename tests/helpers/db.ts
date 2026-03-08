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

/** Get a team ID by team name */
export async function getTeamId(teamName: string): Promise<string | null> {
  const sql = getTestDb();
  try {
    const result = await sql`
      SELECT id FROM teams WHERE name = ${teamName}
    `;
    return result[0]?.id ?? null;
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

/** Seed a member user + team member + program member for attendance tests */
export async function seedProgramMember(
  teamName: string,
  programName: string,
  name: string,
  email: string,
  password: string,
): Promise<{ userId: string; teamMemberId: string; programMemberId: string }> {
  const sql = getTestDb();
  try {
    const hashed = await bcrypt.hash(password, 12);

    // Create or get user
    const userResult = await sql`
      INSERT INTO users (id, email, password, name, role)
      VALUES (gen_random_uuid(), ${email.toLowerCase()}, ${hashed}, ${name}, 'MEMBER')
      ON CONFLICT (email) DO UPDATE SET password = ${hashed}
      RETURNING id
    `;
    const userId = userResult[0].id;

    // Get team ID
    const teamResult = await sql`
      SELECT id FROM teams WHERE name = ${teamName}
    `;
    if (teamResult.length === 0) throw new Error(`Team "${teamName}" not found`);
    const teamId = teamResult[0].id;

    // Get program ID
    const programResult = await sql`
      SELECT id FROM programs WHERE team_id = ${teamId} AND name = ${programName}
    `;
    if (programResult.length === 0) throw new Error(`Program "${programName}" not found`);
    const programId = programResult[0].id;

    // Create team member
    const tmResult = await sql`
      INSERT INTO team_members (id, team_id, user_id, is_active)
      VALUES (gen_random_uuid(), ${teamId}, ${userId}, true)
      ON CONFLICT (team_id, user_id) DO UPDATE SET is_active = true
      RETURNING id
    `;
    const teamMemberId = tmResult[0].id;

    // Create program member
    const pmResult = await sql`
      INSERT INTO program_members (id, program_id, team_member_id, is_active)
      VALUES (gen_random_uuid(), ${programId}, ${teamMemberId}, true)
      ON CONFLICT (program_id, team_member_id) DO UPDATE SET is_active = true
      RETURNING id
    `;
    const programMemberId = pmResult[0].id;

    return { userId, teamMemberId, programMemberId };
  } finally {
    await sql.end();
  }
}

/** Clean up attendance and transactions for a program */
export async function cleanupAttendanceData(programId: string) {
  const sql = getTestDb();
  try {
    const pmIds = await sql`
      SELECT id FROM program_members WHERE program_id = ${programId}
    `;
    if (pmIds.length > 0) {
      const ids = pmIds.map((r) => r.id);
      await sql`DELETE FROM transactions WHERE program_member_id = ANY(${ids})`;
      await sql`DELETE FROM attendance WHERE program_member_id = ANY(${ids})`;
      // Reset balances
      await sql`
        UPDATE program_members
        SET current_balance = 0, total_received = 0
        WHERE program_id = ${programId}
      `;
    }
  } finally {
    await sql.end();
  }
}

/** Clean up attendance and transactions only for members matching an email prefix */
export async function cleanupMemberDataByPrefix(
  programId: string,
  emailPrefix: string,
) {
  const sql = getTestDb();
  try {
    const pms = await sql`
      SELECT pm.id FROM program_members pm
      JOIN team_members tm ON pm.team_member_id = tm.id
      JOIN users u ON tm.user_id = u.id
      WHERE pm.program_id = ${programId} AND u.email LIKE ${emailPrefix + '%'}
    `;
    if (pms.length > 0) {
      const ids = pms.map((r) => r.id);
      await sql`DELETE FROM transactions WHERE program_member_id = ANY(${ids})`;
      await sql`DELETE FROM attendance WHERE program_member_id = ANY(${ids})`;
      await sql`
        UPDATE program_members
        SET current_balance = 0, total_received = 0
        WHERE id = ANY(${ids})
      `;
    }
  } finally {
    await sql.end();
  }
}

/** Set program cutoff time */
export async function setProgramCutoff(programId: string, cutoffTime: string) {
  const sql = getTestDb();
  try {
    await sql`UPDATE programs SET cutoff_time = ${cutoffTime} WHERE id = ${programId}`;
  } finally {
    await sql.end();
  }
}

/** Add a holiday for today */
export async function addTodayHoliday(programId: string, description: string) {
  const sql = getTestDb();
  try {
    const today = new Date().toISOString().split('T')[0];
    await sql`
      INSERT INTO holidays (id, program_id, date, description)
      VALUES (gen_random_uuid(), ${programId}, ${today}, ${description})
      ON CONFLICT (program_id, date) DO NOTHING
    `;
  } finally {
    await sql.end();
  }
}

/** Remove today's holiday */
export async function removeTodayHoliday(programId: string) {
  const sql = getTestDb();
  try {
    const today = new Date().toISOString().split('T')[0];
    await sql`DELETE FROM holidays WHERE program_id = ${programId} AND date = ${today}`;
  } finally {
    await sql.end();
  }
}

/** Seed a debit transaction for a program member (for testing ledger/edit/delete) */
export async function seedDebitTransaction(
  programMemberId: string,
  amountPaise: number,
  description: string,
): Promise<string> {
  const sql = getTestDb();
  try {
    const today = new Date().toISOString().split('T')[0];

    // Get current balance
    const pm = await sql`
      SELECT current_balance FROM program_members WHERE id = ${programMemberId}
    `;
    const currentBalance = pm[0]?.current_balance ?? 0;
    const newBalance = currentBalance - amountPaise;

    // Update balance
    await sql`
      UPDATE program_members SET current_balance = ${newBalance}
      WHERE id = ${programMemberId}
    `;

    // Insert transaction
    const result = await sql`
      INSERT INTO transactions (id, program_member_id, type, amount, balance_after, description, date)
      VALUES (gen_random_uuid(), ${programMemberId}, 'DEBIT', ${amountPaise}, ${newBalance}, ${description}, ${today})
      RETURNING id
    `;
    return result[0].id;
  } finally {
    await sql.end();
  }
}

/** Get a program member's current balance */
export async function getMemberBalance(
  programMemberId: string,
): Promise<number> {
  const sql = getTestDb();
  try {
    const result = await sql`
      SELECT current_balance FROM program_members WHERE id = ${programMemberId}
    `;
    return result[0]?.current_balance ?? 0;
  } finally {
    await sql.end();
  }
}

/** Clean up all schedule entries for a program */
export async function cleanupSchedules(programId: string) {
  const sql = getTestDb();
  try {
    await sql`DELETE FROM schedules WHERE program_id = ${programId}`;
  } finally {
    await sql.end();
  }
}

/** Seed an attendance record for a program member on a specific date */
export async function seedAttendanceRecord(
  programMemberId: string,
  date: string,
  status: 'PRESENT' | 'ABSENT',
) {
  const sql = getTestDb();
  try {
    await sql`
      INSERT INTO attendance (id, program_member_id, date, status)
      VALUES (gen_random_uuid(), ${programMemberId}, ${date}, ${status})
      ON CONFLICT (program_member_id, date) DO UPDATE SET status = ${status}
    `;
  } finally {
    await sql.end();
  }
}

/** Seed a credit transaction for a program member */
export async function seedCreditTransaction(
  programMemberId: string,
  amountPaise: number,
  description: string,
): Promise<string> {
  const sql = getTestDb();
  try {
    const today = new Date();
    const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    // Get current balance
    const pm = await sql`
      SELECT current_balance FROM program_members WHERE id = ${programMemberId}
    `;
    const currentBalance = pm[0]?.current_balance ?? 0;
    const newBalance = currentBalance + amountPaise;

    // Update balance and total_received
    await sql`
      UPDATE program_members
      SET current_balance = ${newBalance}, total_received = total_received + ${amountPaise}
      WHERE id = ${programMemberId}
    `;

    // Insert transaction
    const result = await sql`
      INSERT INTO transactions (id, program_member_id, type, amount, balance_after, description, date)
      VALUES (gen_random_uuid(), ${programMemberId}, 'CREDIT', ${amountPaise}, ${newBalance}, ${description}, ${date})
      RETURNING id
    `;
    return result[0].id;
  } finally {
    await sql.end();
  }
}

/** Get invite code for a program by program ID */
export async function getInviteCode(programId: string): Promise<string | null> {
  const sql = getTestDb();
  try {
    const result = await sql`
      SELECT invite_code FROM programs WHERE id = ${programId}
    `;
    return result[0]?.invite_code ?? null;
  } finally {
    await sql.end();
  }
}

/** Set invite code for a program (for test setup) */
export async function setInviteCode(programId: string, code: string) {
  const sql = getTestDb();
  try {
    await sql`
      UPDATE programs SET invite_code = ${code} WHERE id = ${programId}
    `;
  } finally {
    await sql.end();
  }
}

/** Get program's deposit amount */
export async function getProgramDepositAmount(
  programId: string,
): Promise<number> {
  const sql = getTestDb();
  try {
    const result = await sql`
      SELECT deposit_amount FROM programs WHERE id = ${programId}
    `;
    return result[0]?.deposit_amount ?? 0;
  } finally {
    await sql.end();
  }
}
