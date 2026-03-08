import { auth } from '@/lib/auth/config';
import { redirect } from 'next/navigation';
import { PageHeader } from '@/components/page-header';
import { CreateProgramForm } from '@/components/team/create-program-form';

export default async function CreateStandaloneProgramPage() {
  const session = await auth();
  if (!session?.user) redirect('/login');

  const user = session.user as { id: string; role: string };

  if (user.role !== 'TEAM_ADMIN' && user.role !== 'SUPER_ADMIN') {
    redirect('/member');
  }

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: 'My Programs', href: '/programs' },
          { label: 'Create Program' },
        ]}
        title="Create Program"
        subtitle="Create a standalone program and share the invite link with members"
      />
      <CreateProgramForm />
    </div>
  );
}
