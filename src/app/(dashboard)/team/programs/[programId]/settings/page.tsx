import { auth } from '@/lib/auth/config';
import { redirect, notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { programs } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { getTeamForUser } from '@/lib/auth/team-access';
import { ProgramSettingsForm } from '@/components/team/program-settings-form';
import { InviteLinkSection } from '@/components/team/invite-link-section';
import { PageHeader } from '@/components/page-header';
import { getProgramContext } from '@/lib/queries/program-context';

export default async function ProgramSettingsPage({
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
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: 'My Teams', href: '/team' },
          { label: ctx.teamName, href: `/team/${ctx.teamId}` },
          { label: ctx.programName },
          { label: 'Settings' },
        ]}
        title="Program Settings"
      />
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
      <InviteLinkSection
        programId={program.id}
        inviteCode={program.inviteCode}
      />
    </div>
  );
}
