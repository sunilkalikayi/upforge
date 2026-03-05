import { auth } from '@/lib/auth/config';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { teams } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { CreateTeamForm } from '@/components/team/create-team-form';

export default async function CreateTeamPage() {
  const session = await auth();
  if (!session?.user) redirect('/login');

  // TEAM-R02: If admin already has a team, redirect to dashboard
  const existingTeams = await db
    .select({ id: teams.id })
    .from(teams)
    .where(eq(teams.adminId, session.user.id))
    .limit(1);

  if (existingTeams.length > 0) {
    redirect('/team');
  }

  return (
    <div className="flex flex-1 items-center justify-center">
      <CreateTeamForm />
    </div>
  );
}
