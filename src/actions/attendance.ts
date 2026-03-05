'use server';

import { auth } from '@/lib/auth/config';
import { db } from '@/lib/db';
import {
  attendance,
  programMembers,
  programs,
  teams,
  transactions,
  teamMembers,
} from '@/lib/db/schema';
import { eq, and, isNull } from 'drizzle-orm';
import { getTodayString, isBeforeCutoff, checkHolidayStatus } from '@/lib/attendance';
import { AttendanceStatus, TransactionType } from '@/types';
import { sendEmail } from '@/lib/email/send';
import { absenceDebitEmail } from '@/lib/email/templates/absence-debit';
import { depositExhaustedEmail } from '@/lib/email/templates/deposit-exhausted';
import { getMemberEmailInfo, getBulkMemberEmailInfo } from '@/lib/email/queries';

type ActionResult = {
  error?: string;
};

/** Helper to get admin's team ID */
async function getAdminTeamId(userId: string): Promise<string | null> {
  const userTeams = await db
    .select({ id: teams.id })
    .from(teams)
    .where(eq(teams.adminId, userId))
    .limit(1);
  return userTeams.length > 0 ? userTeams[0].id : null;
}

/** Verify program member belongs to the given team and return program details */
async function verifyProgramMember(programMemberId: string, teamId: string) {
  const result = await db
    .select({
      pmId: programMembers.id,
      programId: programMembers.programId,
      currentBalance: programMembers.currentBalance,
      penaltyAmount: programs.penaltyAmount,
      depositAmount: programs.depositAmount,
      cutoffTime: programs.cutoffTime,
    })
    .from(programMembers)
    .innerJoin(programs, eq(programMembers.programId, programs.id))
    .where(
      and(
        eq(programMembers.id, programMemberId),
        eq(programs.teamId, teamId),
        eq(programMembers.isActive, true),
      ),
    )
    .limit(1);

  return result.length > 0 ? result[0] : null;
}

/** Verify program belongs to the given team */
async function verifyProgram(programId: string, teamId: string) {
  const result = await db
    .select({
      id: programs.id,
      penaltyAmount: programs.penaltyAmount,
      depositAmount: programs.depositAmount,
      cutoffTime: programs.cutoffTime,
    })
    .from(programs)
    .where(and(eq(programs.id, programId), eq(programs.teamId, teamId)))
    .limit(1);

  return result.length > 0 ? result[0] : null;
}

/** Mark attendance for a single program member */
export async function markAttendance(
  programMemberId: string,
  status: AttendanceStatus,
  targetDate?: string,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) {
    return { error: 'You must be logged in.' };
  }

  const user = session.user as { id: string; role: string };
  const isSuperAdmin = user.role === 'SUPER_ADMIN';

  // Get team ID — Super Admin can access any team
  let teamId: string | null = null;
  if (isSuperAdmin) {
    // For Super Admin, derive team from program member
    const pmProgram = await db
      .select({ teamId: programs.teamId })
      .from(programMembers)
      .innerJoin(programs, eq(programMembers.programId, programs.id))
      .where(eq(programMembers.id, programMemberId))
      .limit(1);
    teamId = pmProgram.length > 0 ? pmProgram[0].teamId : null;
  } else {
    teamId = await getAdminTeamId(user.id);
  }

  if (!teamId) return { error: 'Team not found.' };

  const pm = await verifyProgramMember(programMemberId, teamId);
  if (!pm) return { error: 'Program member not found.' };

  const today = getTodayString();
  const dateStr = isSuperAdmin && targetDate ? targetDate : today;

  // Validate date and cutoff for non-Super Admin
  if (!isSuperAdmin) {
    if (dateStr !== today) {
      return { error: 'Attendance can only be marked for today.' };
    }
    if (!isBeforeCutoff(pm.cutoffTime)) {
      return { error: 'Cutoff time has passed. Attendance is locked for today.' };
    }
    const holidayStatus = await checkHolidayStatus(pm.programId, dateStr);
    if (holidayStatus.isHoliday) {
      return { error: `Today is a holiday: ${holidayStatus.reason}` };
    }
  }

  // Check existing attendance record for this date
  const existing = await db
    .select({ id: attendance.id, status: attendance.status })
    .from(attendance)
    .where(
      and(
        eq(attendance.programMemberId, programMemberId),
        eq(attendance.date, dateStr),
      ),
    )
    .limit(1);

  const existingRecord = existing.length > 0 ? existing[0] : null;

  // No change needed
  if (existingRecord && existingRecord.status === status) {
    return {};
  }

  const paymentActive = pm.depositAmount > 0;
  const penaltyAmount = pm.penaltyAmount;

  // Collect debit info for post-transaction email
  let debitInfo: { newBalance: number; previousBalance: number } | null = null;

  await db.transaction(async (tx) => {
    if (existingRecord) {
      // Update existing record
      await tx
        .update(attendance)
        .set({ status, markedBy: user.id, updatedAt: new Date() })
        .where(eq(attendance.id, existingRecord.id));
    } else {
      // Insert new record
      await tx.insert(attendance).values({
        programMemberId,
        date: dateStr,
        status,
        markedBy: user.id,
      });
    }

    // Financial side-effects (only when payment is active)
    if (paymentActive) {
      const wasAbsent = existingRecord?.status === AttendanceStatus.ABSENT;

      if (status === AttendanceStatus.ABSENT && !wasAbsent) {
        // Debit: new absence or PRESENT -> ABSENT
        const newBalance = pm.currentBalance - penaltyAmount;

        await tx
          .update(programMembers)
          .set({ currentBalance: newBalance })
          .where(eq(programMembers.id, programMemberId));

        await tx.insert(transactions).values({
          programMemberId,
          type: TransactionType.DEBIT,
          amount: penaltyAmount,
          balanceAfter: newBalance,
          description: `Absence penalty — ${dateStr}`,
          date: dateStr,
        });

        debitInfo = { newBalance, previousBalance: pm.currentBalance };
      } else if (status === AttendanceStatus.PRESENT && wasAbsent) {
        // Credit reversal: ABSENT -> PRESENT
        const newBalance = pm.currentBalance + penaltyAmount;

        await tx
          .update(programMembers)
          .set({ currentBalance: newBalance })
          .where(eq(programMembers.id, programMemberId));

        await tx.insert(transactions).values({
          programMemberId,
          type: TransactionType.CREDIT,
          amount: penaltyAmount,
          balanceAfter: newBalance,
          description: `Absence reversal — ${dateStr}`,
          date: dateStr,
        });
      }
      // New PRESENT (no existing record): no financial effect
    }
  });

  // NTF-01 + NTF-02: Send debit emails after transaction commits (fire-and-forget)
  if (debitInfo && paymentActive) {
    const { newBalance, previousBalance } = debitInfo;
    void (async () => {
      const info = await getMemberEmailInfo(programMemberId);
      if (!info) return;
      const debitEmail = absenceDebitEmail({
        ...info,
        date: dateStr,
        penaltyAmount,
        remainingBalance: newBalance,
      });
      void sendEmail({ to: info.email, ...debitEmail });
      if (previousBalance > 0 && newBalance <= 0) {
        const exhaustedEmail = depositExhaustedEmail({
          ...info,
          currentBalance: newBalance,
        });
        void sendEmail({ to: info.email, ...exhaustedEmail });
      }
    })();
  }

  return {};
}

/** Bulk mark all active program members as PRESENT */
export async function bulkMarkPresent(programId: string): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) {
    return { error: 'You must be logged in.' };
  }

  const user = session.user as { id: string; role: string };
  const teamId = await getAdminTeamId(user.id);
  if (!teamId) return { error: 'Team not found.' };

  const program = await verifyProgram(programId, teamId);
  if (!program) return { error: 'Program not found.' };

  const today = getTodayString();

  if (!isBeforeCutoff(program.cutoffTime)) {
    return { error: 'Cutoff time has passed. Attendance is locked for today.' };
  }

  const holidayStatus = await checkHolidayStatus(programId, today);
  if (holidayStatus.isHoliday) {
    return { error: `Today is a holiday: ${holidayStatus.reason}` };
  }

  // Get all active program members
  const members = await db
    .select({
      pmId: programMembers.id,
      currentBalance: programMembers.currentBalance,
    })
    .from(programMembers)
    .where(
      and(
        eq(programMembers.programId, programId),
        eq(programMembers.isActive, true),
      ),
    );

  if (members.length === 0) return {};

  // Get existing attendance records for today
  const existingRecords = await db
    .select({
      id: attendance.id,
      programMemberId: attendance.programMemberId,
      status: attendance.status,
    })
    .from(attendance)
    .where(eq(attendance.date, today));

  const recordMap = new Map(
    existingRecords
      .filter((r) => members.some((m) => m.pmId === r.programMemberId))
      .map((r) => [r.programMemberId, r]),
  );

  const paymentActive = program.depositAmount > 0;

  await db.transaction(async (tx) => {
    for (const member of members) {
      const existing = recordMap.get(member.pmId);

      if (!existing) {
        // No record — mark as PRESENT (no financial effect)
        await tx.insert(attendance).values({
          programMemberId: member.pmId,
          date: today,
          status: AttendanceStatus.PRESENT,
          markedBy: user.id,
        });
      } else if (existing.status === AttendanceStatus.ABSENT) {
        // Was ABSENT — flip to PRESENT with credit reversal
        await tx
          .update(attendance)
          .set({
            status: AttendanceStatus.PRESENT,
            markedBy: user.id,
            updatedAt: new Date(),
          })
          .where(eq(attendance.id, existing.id));

        if (paymentActive) {
          const newBalance = member.currentBalance + program.penaltyAmount;

          await tx
            .update(programMembers)
            .set({ currentBalance: newBalance })
            .where(eq(programMembers.id, member.pmId));

          await tx.insert(transactions).values({
            programMemberId: member.pmId,
            type: TransactionType.CREDIT,
            amount: program.penaltyAmount,
            balanceAfter: newBalance,
            description: `Absence reversal — ${today}`,
            date: today,
          });
        }
      }
      // Already PRESENT — no change
    }
  });

  return {};
}

/** Bulk mark all active program members as ABSENT */
export async function bulkMarkAbsent(programId: string): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) {
    return { error: 'You must be logged in.' };
  }

  const user = session.user as { id: string; role: string };
  const teamId = await getAdminTeamId(user.id);
  if (!teamId) return { error: 'Team not found.' };

  const program = await verifyProgram(programId, teamId);
  if (!program) return { error: 'Program not found.' };

  const today = getTodayString();

  if (!isBeforeCutoff(program.cutoffTime)) {
    return { error: 'Cutoff time has passed. Attendance is locked for today.' };
  }

  const holidayStatus = await checkHolidayStatus(programId, today);
  if (holidayStatus.isHoliday) {
    return { error: `Today is a holiday: ${holidayStatus.reason}` };
  }

  // Get all active program members
  const members = await db
    .select({
      pmId: programMembers.id,
      currentBalance: programMembers.currentBalance,
    })
    .from(programMembers)
    .where(
      and(
        eq(programMembers.programId, programId),
        eq(programMembers.isActive, true),
      ),
    );

  if (members.length === 0) return {};

  // Get existing attendance records for today
  const existingRecords = await db
    .select({
      id: attendance.id,
      programMemberId: attendance.programMemberId,
      status: attendance.status,
    })
    .from(attendance)
    .where(eq(attendance.date, today));

  const recordMap = new Map(
    existingRecords
      .filter((r) => members.some((m) => m.pmId === r.programMemberId))
      .map((r) => [r.programMemberId, r]),
  );

  const paymentActive = program.depositAmount > 0;

  // Collect debited members for post-transaction emails
  const debitedMembers: Array<{
    pmId: string;
    newBalance: number;
    previousBalance: number;
  }> = [];

  await db.transaction(async (tx) => {
    for (const member of members) {
      const existing = recordMap.get(member.pmId);

      if (!existing) {
        // No record — mark as ABSENT with debit
        await tx.insert(attendance).values({
          programMemberId: member.pmId,
          date: today,
          status: AttendanceStatus.ABSENT,
          markedBy: user.id,
        });

        if (paymentActive) {
          const newBalance = member.currentBalance - program.penaltyAmount;

          await tx
            .update(programMembers)
            .set({ currentBalance: newBalance })
            .where(eq(programMembers.id, member.pmId));

          await tx.insert(transactions).values({
            programMemberId: member.pmId,
            type: TransactionType.DEBIT,
            amount: program.penaltyAmount,
            balanceAfter: newBalance,
            description: `Absence penalty — ${today}`,
            date: today,
          });

          debitedMembers.push({ pmId: member.pmId, newBalance, previousBalance: member.currentBalance });
        }
      } else if (existing.status === AttendanceStatus.PRESENT) {
        // Was PRESENT — flip to ABSENT with debit
        await tx
          .update(attendance)
          .set({
            status: AttendanceStatus.ABSENT,
            markedBy: user.id,
            updatedAt: new Date(),
          })
          .where(eq(attendance.id, existing.id));

        if (paymentActive) {
          const newBalance = member.currentBalance - program.penaltyAmount;

          await tx
            .update(programMembers)
            .set({ currentBalance: newBalance })
            .where(eq(programMembers.id, member.pmId));

          await tx.insert(transactions).values({
            programMemberId: member.pmId,
            type: TransactionType.DEBIT,
            amount: program.penaltyAmount,
            balanceAfter: newBalance,
            description: `Absence penalty — ${today}`,
            date: today,
          });

          debitedMembers.push({ pmId: member.pmId, newBalance, previousBalance: member.currentBalance });
        }
      }
      // Already ABSENT — no change
    }
  });

  // NTF-01 + NTF-02: Send debit emails after transaction commits (fire-and-forget)
  if (debitedMembers.length > 0) {
    void (async () => {
      const infoMap = await getBulkMemberEmailInfo(debitedMembers.map((m) => m.pmId));
      for (const dm of debitedMembers) {
        const info = infoMap.get(dm.pmId);
        if (!info) continue;
        const debitEmail = absenceDebitEmail({
          ...info,
          date: today,
          penaltyAmount: program.penaltyAmount,
          remainingBalance: dm.newBalance,
        });
        void sendEmail({ to: info.email, ...debitEmail });
        if (dm.previousBalance > 0 && dm.newBalance <= 0) {
          const exhaustedEmail = depositExhaustedEmail({ ...info, currentBalance: dm.newBalance });
          void sendEmail({ to: info.email, ...exhaustedEmail });
        }
      }
    })();
  }

  return {};
}

/** Auto-mark unmarked members as absent after cutoff (lazy evaluation).
 *  Called from the attendance page when loaded after cutoff.
 *  Idempotent — safe to call multiple times. */
export async function autoMarkAbsent(
  programId: string,
): Promise<{ marked: number }> {
  const today = getTodayString();

  // Get program details
  const program = await db
    .select({
      id: programs.id,
      penaltyAmount: programs.penaltyAmount,
      depositAmount: programs.depositAmount,
    })
    .from(programs)
    .where(eq(programs.id, programId))
    .limit(1);

  if (program.length === 0) return { marked: 0 };

  const paymentActive = program[0].depositAmount > 0;

  // Get all active program members
  const members = await db
    .select({
      pmId: programMembers.id,
      currentBalance: programMembers.currentBalance,
    })
    .from(programMembers)
    .where(
      and(
        eq(programMembers.programId, programId),
        eq(programMembers.isActive, true),
      ),
    );

  if (members.length === 0) return { marked: 0 };

  // Get members who already have attendance for today
  const existingRecords = await db
    .select({ programMemberId: attendance.programMemberId })
    .from(attendance)
    .where(eq(attendance.date, today));

  const markedSet = new Set(existingRecords.map((r) => r.programMemberId));
  const unmarked = members.filter((m) => !markedSet.has(m.pmId));

  if (unmarked.length === 0) return { marked: 0 };

  // Collect debited members for post-transaction emails
  const debitedMembers: Array<{
    pmId: string;
    newBalance: number;
    previousBalance: number;
  }> = [];

  await db.transaction(async (tx) => {
    for (const member of unmarked) {
      // markedBy = null indicates system-marked
      await tx.insert(attendance).values({
        programMemberId: member.pmId,
        date: today,
        status: AttendanceStatus.ABSENT,
        markedBy: null,
      });

      if (paymentActive) {
        const newBalance = member.currentBalance - program[0].penaltyAmount;

        await tx
          .update(programMembers)
          .set({ currentBalance: newBalance })
          .where(eq(programMembers.id, member.pmId));

        await tx.insert(transactions).values({
          programMemberId: member.pmId,
          type: TransactionType.DEBIT,
          amount: program[0].penaltyAmount,
          balanceAfter: newBalance,
          description: `Auto-absence penalty — ${today}`,
          date: today,
        });

        debitedMembers.push({ pmId: member.pmId, newBalance, previousBalance: member.currentBalance });
      }
    }
  });

  // NTF-01 + NTF-02: Send debit emails after transaction commits (fire-and-forget)
  if (debitedMembers.length > 0) {
    void (async () => {
      const infoMap = await getBulkMemberEmailInfo(debitedMembers.map((m) => m.pmId));
      for (const dm of debitedMembers) {
        const info = infoMap.get(dm.pmId);
        if (!info) continue;
        const debitEmail = absenceDebitEmail({
          ...info,
          date: today,
          penaltyAmount: program[0].penaltyAmount,
          remainingBalance: dm.newBalance,
        });
        void sendEmail({ to: info.email, ...debitEmail });
        if (dm.previousBalance > 0 && dm.newBalance <= 0) {
          const exhaustedEmail = depositExhaustedEmail({ ...info, currentBalance: dm.newBalance });
          void sendEmail({ to: info.email, ...exhaustedEmail });
        }
      }
    })();
  }

  return { marked: unmarked.length };
}
