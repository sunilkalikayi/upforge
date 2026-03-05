import { auth } from '@/lib/auth/config';
import { NextResponse } from 'next/server';

const publicRoutes = ['/login', '/signup'];

const roleRoutes: Record<string, string[]> = {
  SUPER_ADMIN: ['/admin', '/team', '/member'],
  TEAM_ADMIN: ['/team'],
  MEMBER: ['/member'],
};

const roleDashboards: Record<string, string> = {
  SUPER_ADMIN: '/admin',
  TEAM_ADMIN: '/team',
  MEMBER: '/member',
};

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const session = req.auth;

  // Public routes: redirect to dashboard if already logged in
  if (publicRoutes.some((route) => pathname.startsWith(route))) {
    if (session?.user) {
      const role = (session.user as { role: string }).role;
      const dashboard = roleDashboards[role] || '/login';
      return NextResponse.redirect(new URL(dashboard, req.url));
    }
    return NextResponse.next();
  }

  // Protected routes: require authentication
  if (!session?.user) {
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(loginUrl);
  }

  const role = (session.user as { role: string }).role;

  // Check role-based access
  const allowedPrefixes = roleRoutes[role] || [];
  const hasAccess = allowedPrefixes.some((prefix) =>
    pathname.startsWith(prefix),
  );

  if (!hasAccess) {
    const dashboard = roleDashboards[role] || '/login';
    return NextResponse.redirect(new URL(dashboard, req.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)',
  ],
};
