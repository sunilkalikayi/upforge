import { auth } from '@/lib/auth/config';
import { redirect, notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { teams, programs } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { ProgramSettingsForm } from '@/components/team/program-settings-form';

export default async function ProgramSettingsPage({
  params,
}: {
  params: Promise<{ programId: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect('/login');

  const { programId } = await params;

  // Get admin's team
  const userTeams = await db
    .select({ id: teams.id })
    .from(teams)
    .where(eq(teams.adminId, session.user.id))
    .limit(1);

  if (userTeams.length === 0) {
    redirect('/team/create');
  }

  const teamId = userTeams[0].id;

  // Get program (must belong to admin's team)
  const programResults = await db
    .select()
    .from(programs)
    .where(and(eq(programs.id, programId), eq(programs.teamId, teamId)))
    .limit(1);

  if (programResults.length === 0) {
    notFound();
  }

  const program = programResults[0];

  return (
    <div className="flex flex-1 items-center justify-center">
      <ProgramSettingsForm
        program={{
          id: program.id,
          name: program.name,
          penaltyAmount: program.penaltyAmount,
          courseDuration: program.courseDuration,
          courseDurationUnit: program.courseDurationUnit,
          depositAmount: program.depositAmount,
          cutoffTime: program.cutoffTime,
          saturdayHoliday: program.saturdayHoliday,
          sundayHoliday: program.sundayHoliday,
        }}
      />
    </div>
  );
}
