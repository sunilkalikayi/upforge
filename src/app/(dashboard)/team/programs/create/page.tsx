import { auth } from '@/lib/auth/config';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { teams } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { CreateProgramForm } from '@/components/team/create-program-form';

export default async function CreateProgramPage() {
  const session = await auth();
  if (!session?.user) redirect('/login');

  // Must have a team first
  const userTeams = await db
    .select({ id: teams.id })
    .from(teams)
    .where(eq(teams.adminId, session.user.id))
    .limit(1);

  if (userTeams.length === 0) {
    redirect('/team/create');
  }

  return (
    <div className="flex flex-1 items-center justify-center">
      <CreateProgramForm />
    </div>
  );
}
