'use server';

import { auth } from '@/lib/auth/config';
import { db } from '@/lib/db';
import {
  teams,
  programs,
  programMembers,
  transactions,
} from '@/lib/db/schema';
import { eq, and, gt } from 'drizzle-orm';
import { getTodayString } from '@/lib/attendance';
import { TransactionType } from '@/types';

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

/** Verify program member belongs to a team and payment is active */
async function verifyProgramMemberForPayment(
  programMemberId: string,
  teamId: string,
) {
  const result = await db
    .select({
      pmId: programMembers.id,
      programId: programMembers.programId,
      currentBalance: programMembers.currentBalance,
      totalReceived: programMembers.totalReceived,
      depositAmount: programs.depositAmount,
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

/** Add a manual credit (record received deposit) */
export async function addCredit(
  programMemberId: string,
  amountPaise: number,
  description?: string,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) {
    return { error: 'You must be logged in.' };
  }

  const user = session.user as { id: string; role: string };

  // Get team ID
  let teamId: string | null = null;
  if (user.role === 'SUPER_ADMIN') {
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

  const pm = await verifyProgramMemberForPayment(programMemberId, teamId);
  if (!pm) return { error: 'Program member not found.' };

  if (pm.depositAmount === 0) {
    return { error: 'Payment system is disabled for this program.' };
  }

  // Validate amount: min ₹1 (100 paise), max ₹10,00,000 (100000000 paise)
  if (!Number.isInteger(amountPaise) || amountPaise < 100) {
    return { error: 'Amount must be at least ₹1.' };
  }
  if (amountPaise > 100000000) {
    return { error: 'Amount cannot exceed ₹10,00,000.' };
  }

  // Validate description
  if (description && description.length > 200) {
    return { error: 'Description must be under 200 characters.' };
  }

  const today = getTodayString();
  const newBalance = pm.currentBalance + amountPaise;

  await db.transaction(async (tx) => {
    await tx
      .update(programMembers)
      .set({
        currentBalance: newBalance,
        totalReceived: pm.totalReceived + amountPaise,
      })
      .where(eq(programMembers.id, programMemberId));

    await tx.insert(transactions).values({
      programMemberId,
      type: TransactionType.CREDIT,
      amount: amountPaise,
      balanceAfter: newBalance,
      description: description?.trim() || `Deposit received — ${today}`,
      date: today,
    });
  });

  return {};
}

/** Recalculate balanceAfter for all transactions after a given one */
async function recalculateSubsequentBalances(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  programMemberId: string,
  afterCreatedAt: Date,
) {
  // Fetch all subsequent transactions in order
  const subsequent = await tx
    .select({
      id: transactions.id,
      type: transactions.type,
      amount: transactions.amount,
      balanceAfter: transactions.balanceAfter,
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.programMemberId, programMemberId),
        gt(transactions.createdAt, afterCreatedAt),
      ),
    )
    .orderBy(transactions.createdAt);

  if (subsequent.length === 0) return;

  // Get the balanceAfter of the transaction just before the first subsequent one
  // This is the current member's balance minus the effect of all subsequent transactions
  // Easier: just walk forward from the modified transaction's new balanceAfter

  // We need the balanceAfter of the transaction right before the first subsequent one
  // Find it by querying the transaction at or just before afterCreatedAt
  const prior = await tx
    .select({ balanceAfter: transactions.balanceAfter })
    .from(transactions)
    .where(
      and(
        eq(transactions.programMemberId, programMemberId),
      ),
    )
    .orderBy(transactions.createdAt);

  // Rebuild from scratch: walk all transactions in order, recalculate running balance
  let runningBalance = 0;

  // Get all transactions for this member (including the edited one, excluding deleted ones)
  const allTxns = await tx
    .select({
      id: transactions.id,
      type: transactions.type,
      amount: transactions.amount,
    })
    .from(transactions)
    .where(eq(transactions.programMemberId, programMemberId))
    .orderBy(transactions.createdAt);

  for (const txn of allTxns) {
    if (txn.type === TransactionType.DEBIT) {
      runningBalance -= txn.amount;
    } else {
      runningBalance += txn.amount;
    }
    await tx
      .update(transactions)
      .set({ balanceAfter: runningBalance })
      .where(eq(transactions.id, txn.id));
  }
}

/** Edit a debit transaction amount (Super Admin only) */
export async function editDebit(
  transactionId: string,
  newAmountPaise: number,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) {
    return { error: 'You must be logged in.' };
  }

  const user = session.user as { id: string; role: string };
  if (user.role !== 'SUPER_ADMIN') {
    return { error: 'Only Super Admin can modify debit transactions.' };
  }

  // Validate amount
  if (!Number.isInteger(newAmountPaise) || newAmountPaise < 100) {
    return { error: 'Amount must be at least ₹1.' };
  }
  if (newAmountPaise > 100000000) {
    return { error: 'Amount cannot exceed ₹10,00,000.' };
  }

  // Get transaction
  const txnResult = await db
    .select()
    .from(transactions)
    .where(eq(transactions.id, transactionId))
    .limit(1);

  if (txnResult.length === 0) {
    return { error: 'Transaction not found.' };
  }

  const txn = txnResult[0];

  if (txn.type !== TransactionType.DEBIT) {
    return { error: 'Only debit transactions can be edited.' };
  }

  const diff = txn.amount - newAmountPaise; // positive if reducing debit

  await db.transaction(async (tx) => {
    // Update member balance
    await tx
      .update(programMembers)
      .set({
        currentBalance: programMembers.currentBalance,
      })
      .where(eq(programMembers.id, txn.programMemberId));

    // Actually update with SQL expression
    const pm = await tx
      .select({ currentBalance: programMembers.currentBalance })
      .from(programMembers)
      .where(eq(programMembers.id, txn.programMemberId))
      .limit(1);

    if (pm.length > 0) {
      await tx
        .update(programMembers)
        .set({ currentBalance: pm[0].currentBalance + diff })
        .where(eq(programMembers.id, txn.programMemberId));
    }

    // Update the transaction amount
    await tx
      .update(transactions)
      .set({ amount: newAmountPaise })
      .where(eq(transactions.id, transactionId));

    // Recalculate all balanceAfter values
    await recalculateSubsequentBalances(
      tx,
      txn.programMemberId,
      new Date(0), // recalculate all from beginning
    );
  });

  return {};
}

/** Delete a debit transaction (Super Admin only) */
export async function deleteDebit(
  transactionId: string,
): Promise<ActionResult> {
  const session = await auth();
  if (!session?.user) {
    return { error: 'You must be logged in.' };
  }

  const user = session.user as { id: string; role: string };
  if (user.role !== 'SUPER_ADMIN') {
    return { error: 'Only Super Admin can delete debit transactions.' };
  }

  // Get transaction
  const txnResult = await db
    .select()
    .from(transactions)
    .where(eq(transactions.id, transactionId))
    .limit(1);

  if (txnResult.length === 0) {
    return { error: 'Transaction not found.' };
  }

  const txn = txnResult[0];

  if (txn.type !== TransactionType.DEBIT) {
    return { error: 'Only debit transactions can be deleted.' };
  }

  await db.transaction(async (tx) => {
    // Restore balance
    const pm = await tx
      .select({ currentBalance: programMembers.currentBalance })
      .from(programMembers)
      .where(eq(programMembers.id, txn.programMemberId))
      .limit(1);

    if (pm.length > 0) {
      await tx
        .update(programMembers)
        .set({ currentBalance: pm[0].currentBalance + txn.amount })
        .where(eq(programMembers.id, txn.programMemberId));
    }

    // Delete the transaction
    await tx.delete(transactions).where(eq(transactions.id, transactionId));

    // Recalculate all balanceAfter values for remaining transactions
    await recalculateSubsequentBalances(
      tx,
      txn.programMemberId,
      new Date(0), // recalculate all from beginning
    );
  });

  return {};
}
