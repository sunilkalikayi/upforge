import { auth } from '@/lib/auth/config';
import { redirect } from 'next/navigation';
import { ThemeToggle } from '@/components/theme-toggle';
import { LogoutButton } from '@/components/auth/logout-button';
import { DashboardNav } from '@/components/dashboard-nav';
import { Separator } from '@/components/ui/separator';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user) {
    redirect('/login');
  }

  const user = session.user as { name: string; email: string; role: string };

  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="flex h-14 items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-3">
            <DashboardNav
              role={user.role}
              userName={user.name}
              themeToggle={<ThemeToggle />}
              logoutButton={<LogoutButton />}
            />
            <h1 className="text-lg font-semibold sm:order-first">UpForge</h1>
            <Separator orientation="vertical" className="hidden h-6 sm:block" />
          </div>
          <div className="hidden items-center gap-2 sm:flex">
            <span className="text-sm text-muted-foreground">{user.name}</span>
            <ThemeToggle />
            <LogoutButton />
          </div>
          {/* Mobile: only show theme toggle in header */}
          <div className="flex items-center gap-2 sm:hidden">
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="flex-1 p-4 md:p-6">{children}</main>
    </div>
  );
}
