import { auth } from '@/lib/auth/config';
import { redirect, notFound } from 'next/navigation';
import { db } from '@/lib/db';
import {
  teams,
  programs,
  programMembers,
  teamMembers,
  users,
  transactions,
} from '@/lib/db/schema';
import { eq, and, gte, lte, desc } from 'drizzle-orm';
import { toRupees } from '@/lib/utils';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { BanknoteIcon, Wallet } from 'lucide-react';
import { TransactionLedger } from '@/components/team/transaction-ledger';

export default async function LedgerPage({
  params,
  searchParams,
}: {
  params: Promise<{ programId: string }>;
  searchParams: Promise<{
    member?: string;
    type?: string;
    from?: string;
    to?: string;
  }>;
}) {
  const session = await auth();
  if (!session?.user) redirect('/login');

  const { programId } = await params;
  const filters = await searchParams;
  const user = session.user as { id: string; role: string };
  const isSuperAdmin = user.role === 'SUPER_ADMIN';

  // Get team — Team Admin's own team, or derive from program for Super Admin
  let teamId: string | null = null;
  if (isSuperAdmin) {
    const prog = await db
      .select({ teamId: programs.teamId })
      .from(programs)
      .where(eq(programs.id, programId))
      .limit(1);
    teamId = prog.length > 0 ? prog[0].teamId : null;
  } else {
    const userTeams = await db
      .select({ id: teams.id })
      .from(teams)
      .where(eq(teams.adminId, user.id))
      .limit(1);
    if (userTeams.length === 0) redirect('/team/create');
    teamId = userTeams[0].id;
  }

  if (!teamId) notFound();

  // Get program
  const programResults = await db
    .select({
      id: programs.id,
      name: programs.name,
      depositAmount: programs.depositAmount,
    })
    .from(programs)
    .where(and(eq(programs.id, programId), eq(programs.teamId, teamId)))
    .limit(1);

  if (programResults.length === 0) notFound();

  const program = programResults[0];

  // Payment system disabled
  if (program.depositAmount === 0) {
    return (
      <div className="space-y-4">
        <h2 className="text-2xl font-bold">{program.name} — Ledger</h2>
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <BanknoteIcon className="mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="mb-2 text-lg font-semibold">
              Payment System Disabled
            </h3>
            <p className="text-muted-foreground">
              This program has no deposit amount set. Financial tracking is
              disabled.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Build query conditions
  const conditions = [
    eq(programMembers.programId, programId),
  ];

  if (filters.member) {
    conditions.push(eq(transactions.programMemberId, filters.member));
  }
  if (filters.type === 'DEBIT' || filters.type === 'CREDIT') {
    conditions.push(eq(transactions.type, filters.type));
  }
  if (filters.from) {
    conditions.push(gte(transactions.date, filters.from));
  }
  if (filters.to) {
    conditions.push(lte(transactions.date, filters.to));
  }

  // Fetch transactions
  const txns = await db
    .select({
      id: transactions.id,
      programMemberId: transactions.programMemberId,
      type: transactions.type,
      amount: transactions.amount,
      balanceAfter: transactions.balanceAfter,
      description: transactions.description,
      date: transactions.date,
      createdAt: transactions.createdAt,
      memberName: users.name,
    })
    .from(transactions)
    .innerJoin(
      programMembers,
      eq(transactions.programMemberId, programMembers.id),
    )
    .innerJoin(teamMembers, eq(programMembers.teamMemberId, teamMembers.id))
    .innerJoin(users, eq(teamMembers.userId, users.id))
    .where(and(...conditions))
    .orderBy(desc(transactions.date), desc(transactions.createdAt))
    .limit(200);

  // Get member list for filter dropdown
  const memberOptions = await db
    .select({
      id: programMembers.id,
      name: users.name,
    })
    .from(programMembers)
    .innerJoin(teamMembers, eq(programMembers.teamMemberId, teamMembers.id))
    .innerJoin(users, eq(teamMembers.userId, users.id))
    .where(
      and(
        eq(programMembers.programId, programId),
        eq(programMembers.isActive, true),
      ),
    )
    .orderBy(users.name);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">
            {program.name} — Transaction Ledger
          </h2>
          <p className="text-sm text-muted-foreground">
            {txns.length} transaction{txns.length !== 1 ? 's' : ''}
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link
            href={`/team/programs/${programId}/deposits`}
            className="gap-1.5"
          >
            <Wallet className="h-3.5 w-3.5" />
            Deposits
          </Link>
        </Button>
      </div>
      <TransactionLedger
        transactions={txns}
        memberOptions={memberOptions}
        programId={programId}
        currentFilters={filters}
        isSuperAdmin={isSuperAdmin}
      />
    </div>
  );
}
