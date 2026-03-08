'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Separator } from '@/components/ui/separator';
import { LayoutGrid, BookOpen, Shield, Menu, LinkIcon } from 'lucide-react';

type DashboardNavProps = {
  role: string;
  userName: string;
  themeToggle: React.ReactNode;
  logoutButton: React.ReactNode;
};

const navIcons: Record<string, React.ReactNode> = {
  '/team': <LayoutGrid className="h-4 w-4" />,
  '/programs': <LinkIcon className="h-4 w-4" />,
  '/member': <BookOpen className="h-4 w-4" />,
  '/admin': <Shield className="h-4 w-4" />,
};

export function DashboardNav({
  role,
  userName,
  themeToggle,
  logoutButton,
}: DashboardNavProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const links = [
    { href: '/team', label: 'My Teams' },
    ...(role === 'TEAM_ADMIN' || role === 'SUPER_ADMIN'
      ? [{ href: '/programs', label: 'Invite Links' }]
      : []),
    { href: '/member', label: 'My Programs' },
    ...(role === 'SUPER_ADMIN' ? [{ href: '/admin', label: 'Admin' }] : []),
  ];

  return (
    <>
      {/* Desktop nav */}
      <nav className="hidden items-center gap-1 sm:flex">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
              pathname.startsWith(link.href)
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
            )}
          >
            {navIcons[link.href]}
            {link.label}
          </Link>
        ))}
      </nav>

      {/* Mobile hamburger */}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild className="sm:hidden">
          <Button variant="ghost" size="icon">
            <Menu className="h-5 w-5" />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-64">
          <SheetHeader>
            <SheetTitle className="text-left text-lg font-semibold">
              UpForge
            </SheetTitle>
          </SheetHeader>
          <Separator className="my-4" />
          <nav className="flex flex-col gap-1">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className={cn(
                  'flex items-center gap-2 rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
                  pathname.startsWith(link.href)
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                )}
              >
                {navIcons[link.href]}
                {link.label}
              </Link>
            ))}
          </nav>
          <Separator className="my-4" />
          <div className="space-y-3 px-3">
            <p className="text-sm text-muted-foreground">{userName}</p>
            <div className="flex items-center gap-2">
              {themeToggle}
              {logoutButton}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
