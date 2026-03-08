import { auth } from '@/lib/auth/config';
import { redirect, notFound } from 'next/navigation';
import { db } from '@/lib/db';
import {
  programs,
  programMembers,
  teamMembers,
  users,
} from '@/lib/db/schema';
import { eq, and, sql } from 'drizzle-orm';
import { getTeamForUser } from '@/lib/auth/team-access';
import { toRupees } from '@/lib/utils';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { FileText, BanknoteIcon } from 'lucide-react';
import { AddCreditDialog } from '@/components/team/add-credit-dialog';
import { PageHeader } from '@/components/page-header';
import { getProgramContext } from '@/lib/queries/program-context';

export default async function DepositsPage({
  params,
}: {
  params: Promise<{ programId: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect('/login');

  const { programId } = await params;
  const user = session.user as { id: string; role: string };

  const teamId = await getTeamForUser(user, programId);
  if (!teamId) redirect(user.role === 'SUPER_ADMIN' ? '/admin' : '/team/create');

  const ctx = await getProgramContext(programId);
  if (!ctx) redirect('/team');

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
        <PageHeader
          breadcrumbs={[
            { label: 'My Teams', href: '/team' },
            { label: ctx.teamName, href: `/team/${ctx.teamId}` },
            { label: ctx.programName },
            { label: 'Deposits' },
          ]}
          title="Deposits"
        />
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

  // Fetch all active program members with financial data
  const members = await db
    .select({
      programMemberId: programMembers.id,
      memberName: users.name,
      memberEmail: users.email,
      currentBalance: programMembers.currentBalance,
      totalReceived: programMembers.totalReceived,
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

  // Calculate program-level totals
  const totalRequired = program.depositAmount * members.length;
  const totalReceived = members.reduce((sum, m) => sum + m.totalReceived, 0);
  const totalPending = Math.max(0, totalRequired - totalReceived);

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumbs={[
          { label: 'My Teams', href: '/team' },
          { label: ctx.teamName, href: `/team/${ctx.teamId}` },
          { label: ctx.programName },
          { label: 'Deposits' },
        ]}
        title="Deposits"
        subtitle={`${members.length} member${members.length !== 1 ? 's' : ''} enrolled`}
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link
              href={`/team/programs/${programId}/ledger`}
              className="gap-1.5"
            >
              <FileText className="h-3.5 w-3.5" />
              Transaction Ledger
            </Link>
          </Button>
        }
      />

      {/* Program-level summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Required</CardDescription>
            <CardTitle className="text-2xl">
              {toRupees(totalRequired)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {toRupees(program.depositAmount)} × {members.length} members
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Received</CardDescription>
            <CardTitle className="text-2xl text-success">
              {toRupees(totalReceived)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {totalReceived >= totalRequired
                ? 'All deposits collected'
                : `${Math.round((totalReceived / totalRequired) * 100) || 0}% collected`}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Pending</CardDescription>
            <CardTitle className="text-2xl text-warning">
              {toRupees(totalPending)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {totalPending === 0
                ? 'No pending deposits'
                : `From ${members.filter((m) => m.totalReceived < program.depositAmount).length} members`}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Member deposits table */}
      {members.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <p className="text-muted-foreground">
              No members enrolled. Enroll members to track deposits.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead className="hidden sm:table-cell">Email</TableHead>
                <TableHead className="hidden sm:table-cell">Required</TableHead>
                <TableHead>Received</TableHead>
                <TableHead className="hidden sm:table-cell">Pending</TableHead>
                <TableHead>Balance</TableHead>
                <TableHead className="w-28" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((member) => {
                const pending = program.depositAmount - member.totalReceived;
                return (
                  <TableRow key={member.programMemberId}>
                    <TableCell className="font-medium">
                      {member.memberName}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-muted-foreground">
                      {member.memberEmail}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">{toRupees(program.depositAmount)}</TableCell>
                    <TableCell className="text-success">
                      {toRupees(member.totalReceived)}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      {pending <= 0 ? (
                        <Badge
                          variant="secondary"
                          className="bg-success/10 text-success"
                        >
                          Fully paid
                        </Badge>
                      ) : (
                        <span className="text-warning">
                          {toRupees(pending)}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span
                        className={
                          member.currentBalance < 0
                            ? 'font-medium text-destructive'
                            : ''
                        }
                      >
                        {toRupees(member.currentBalance)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <AddCreditDialog
                        programMemberId={member.programMemberId}
                        memberName={member.memberName}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          </div>
        </Card>
      )}
    </div>
  );
}
