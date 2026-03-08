import { auth } from '@/lib/auth/config';
import { redirect } from 'next/navigation';
import { CreateTeamForm } from '@/components/team/create-team-form';

export default async function CreateTeamPage() {
  const session = await auth();
  if (!session?.user) redirect('/login');

  return (
    <div className="flex flex-1 items-center justify-center">
      <CreateTeamForm />
    </div>
  );
}
