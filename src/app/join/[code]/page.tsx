import { auth } from '@/lib/auth/config';
import { db } from '@/lib/db';
import { programs, teams, programMembers, teamMembers } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { ThemeToggle } from '@/components/theme-toggle';
import { JoinProgramClient } from '@/components/join-program-client';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { toRupees } from '@/lib/utils';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default async function JoinPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const session = await auth();

  // Look up program by invite code
  const programResults = await db
    .select({
      id: programs.id,
      name: programs.name,
      teamId: programs.teamId,
      penaltyAmount: programs.penaltyAmount,
      depositAmount: programs.depositAmount,
      courseDuration: programs.courseDuration,
      courseDurationUnit: programs.courseDurationUnit,
      isActive: programs.isActive,
    })
    .from(programs)
    .where(eq(programs.inviteCode, code))
    .limit(1);

  if (programResults.length === 0) {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center bg-muted p-6">
        <div className="absolute right-4 top-4">
          <ThemeToggle />
        </div>
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-xl">Invalid Invite Link</CardTitle>
            <CardDescription>
              This invite link is invalid or has expired.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <Link href="/login">
              <Button variant="outline">Go to Login</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const program = programResults[0];

  if (!program.isActive) {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center bg-muted p-6">
        <div className="absolute right-4 top-4">
          <ThemeToggle />
        </div>
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-xl">Program Inactive</CardTitle>
            <CardDescription>
              This program is no longer active and not accepting new members.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  // Get team name
  const teamResult = await db
    .select({ name: teams.name })
    .from(teams)
    .where(eq(teams.id, program.teamId))
    .limit(1);
  const teamName = teamResult[0]?.name || 'Unknown Team';

  // Check if user is already enrolled
  let alreadyEnrolled = false;
  if (session?.user) {
    const user = session.user as { id: string };
    const tm = await db
      .select({ id: teamMembers.id })
      .from(teamMembers)
      .where(and(eq(teamMembers.teamId, program.teamId), eq(teamMembers.userId, user.id)))
      .limit(1);

    if (tm.length > 0) {
      const pm = await db
        .select({ id: programMembers.id })
        .from(programMembers)
        .where(
          and(
            eq(programMembers.programId, program.id),
            eq(programMembers.teamMemberId, tm[0].id),
            eq(programMembers.isActive, true),
          ),
        )
        .limit(1);
      alreadyEnrolled = pm.length > 0;
    }
  }

  const isAuthenticated = !!session?.user;

  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-muted p-6">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-xl">Join Program</CardTitle>
          <CardDescription>
            You&apos;ve been invited to join a program
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2 rounded-md border p-4">
            <h3 className="text-lg font-semibold">{program.name}</h3>
            <p className="text-sm text-muted-foreground">Team: {teamName}</p>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <span className="text-muted-foreground">Duration:</span>{' '}
                {program.courseDuration} {program.courseDurationUnit.toLowerCase()}
              </div>
              {program.depositAmount > 0 && (
                <div>
                  <span className="text-muted-foreground">Deposit:</span>{' '}
                  {toRupees(program.depositAmount)}
                </div>
              )}
              {program.penaltyAmount > 0 && (
                <div>
                  <span className="text-muted-foreground">Penalty:</span>{' '}
                  {toRupees(program.penaltyAmount)}/day
                </div>
              )}
            </div>
          </div>

          {isAuthenticated ? (
            <JoinProgramClient
              inviteCode={code}
              alreadyEnrolled={alreadyEnrolled}
            />
          ) : (
            <div className="space-y-2">
              <Link href={`/signup?callbackUrl=${encodeURIComponent(`/join/${code}`)}&role=MEMBER`}>
                <Button className="w-full">Sign Up to Join</Button>
              </Link>
              <Link href={`/login?callbackUrl=${encodeURIComponent(`/join/${code}`)}`}>
                <Button variant="outline" className="w-full">
                  Log In to Join
                </Button>
              </Link>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
