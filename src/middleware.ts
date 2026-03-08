import { auth } from '@/lib/auth/config';
import { NextResponse } from 'next/server';

const publicRoutes = ['/login', '/signup'];

// Semi-public routes: accessible to both authenticated and unauthenticated users
const semiPublicRoutes = ['/join'];

const roleRoutes: Record<string, string[]> = {
  SUPER_ADMIN: ['/admin', '/team', '/member', '/programs'],
  TEAM_ADMIN: ['/team', '/member', '/programs'],
  MEMBER: ['/team', '/member'],
};

const roleDashboards: Record<string, string> = {
  SUPER_ADMIN: '/admin',
  TEAM_ADMIN: '/team',
  MEMBER: '/member',
};

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const session = req.auth;

  // Semi-public routes: allow both auth and unauth users through
  if (semiPublicRoutes.some((route) => pathname.startsWith(route))) {
    return NextResponse.next();
  }

  // Public routes: redirect to dashboard if already logged in
  if (publicRoutes.some((route) => pathname.startsWith(route))) {
    if (session?.user) {
      // Check for callbackUrl and redirect there instead of dashboard
      const callbackUrl = req.nextUrl.searchParams.get('callbackUrl');
      if (callbackUrl) {
        return NextResponse.redirect(new URL(callbackUrl, req.url));
      }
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
