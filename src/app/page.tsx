import { auth } from '@/lib/auth/config';
import { redirect } from 'next/navigation';

export default async function Home() {
  const session = await auth();

  if (!session?.user) {
    redirect('/login');
  }

  const user = session.user as { role: string };

  switch (user.role) {
    case 'SUPER_ADMIN':
      redirect('/admin');
    case 'TEAM_ADMIN':
      redirect('/team');
    case 'MEMBER':
      redirect('/member');
    default:
      redirect('/login');
  }
}
