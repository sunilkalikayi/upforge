import { auth } from '@/lib/auth/config';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { teams } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { CreateProgramForm } from '@/components/team/create-program-form';
import { PageHeader } from '@/components/page-header';

export default async function CreateProgramPage({
  params,
}: {
  params: Promise<{ teamId: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect('/login');

  const { teamId } = await params;
  const user = session.user as { id: string; role: string };

  // Verify user owns this team (or is SUPER_ADMIN)
  const teamResult = await db
    .select({ id: teams.id, name: teams.name, adminId: teams.adminId })
    .from(teams)
    .where(eq(teams.id, teamId))
    .limit(1);

  if (teamResult.length === 0 || (user.role !== 'SUPER_ADMIN' && teamResult[0].adminId !== user.id)) {
    redirect('/team');
  }

  const teamName = teamResult[0].name;

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: 'My Teams', href: '/team' },
          { label: teamName, href: `/team/${teamId}` },
          { label: 'Create Program' },
        ]}
        title="Create Program"
      />
      <div className="flex flex-1 items-center justify-center">
        <CreateProgramForm teamId={teamId} />
      </div>
    </div>
  );
}
