'use client';

import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { buttonVariants } from '@heroui/react';
import AdminShell, { isAdminPath } from '@/components/admin/AdminShell';
import Navbar, { NavItem } from '@/components/nav/Navbar';
import UserMenu from '@/components/nav/UserMenu';
import HelpChat from '@/components/user/HelpChat';
import { useLocale } from '@/context/LocaleContext';
import { usePublicNavLinks, useUserNavLinks } from '@/hooks/useAppNavLinks';
import { logoutOnClient, useSession } from '@/hooks/useSession';
import { isFocusSessionPath, isGeoGatePath } from '@/lib/sessionUi';

interface NavbarLayoutProps {
  children: React.ReactNode;
}

export default function NavbarLayout({ children }: NavbarLayoutProps) {
  const { t } = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const { session, loading, invalidate } = useSession();

  const userNavLinks = useUserNavLinks();
  const publicLinks = usePublicNavLinks();

  const user = session
    ? {
        name: session.user.email ?? 'User',
        email: session.user.email ?? '',
        role: session.role ?? 'user',
      }
    : null;

  const handleLogout = async () => {
    invalidate();
    try {
      await logoutOnClient();
    } catch (err) {
      console.error('[NavbarLayout] Logout request failed:', err);
    } finally {
      invalidate();
      router.push('/');
      router.refresh();
    }
  };

  const isUserRoute =
    (pathname?.startsWith('/home') ||
      pathname?.startsWith('/assessments') ||
      pathname?.startsWith('/lessons') ||
      pathname?.startsWith('/diary') ||
      pathname?.startsWith('/journal') ||
      pathname?.startsWith('/onboarding') ||
      pathname?.startsWith('/modules') ||
      pathname?.startsWith('/breathe') ||
      pathname?.startsWith('/pause') ||
      pathname?.startsWith('/practice') ||
      pathname?.startsWith('/listen') ||
      pathname?.startsWith('/profile') ||
      pathname?.startsWith('/wind-down') ||
      pathname?.startsWith('/starting-out') ||
      pathname?.startsWith('/reflection') ||
      pathname?.startsWith('/packages') ||
      pathname?.startsWith('/settings')) ??
    false;
  const isAdminRoute = isAdminPath(pathname);
  const isAuthRoute =
    pathname === '/login' ||
    pathname === '/signup' ||
    pathname === '/reset-password' ||
    (pathname?.startsWith('/auth') ?? false);
  const isFocusSession = isFocusSessionPath(pathname);
  const isOnboarding = pathname === '/onboarding';
  const isGeoGate = isGeoGatePath(pathname) || pathname === '/maintenance';

  if (isAuthRoute || isFocusSession || isOnboarding || isGeoGate) return <>{children}</>;

  if (isAdminRoute) {
    return <AdminShell>{children}</AdminShell>;
  }

  let links: NavItem[] = publicLinks;
  if (isUserRoute) {
    links = userNavLinks;
  }

  const isPublicPage = !isUserRoute && !isAdminRoute;
  const homeHref = user?.role === 'admin' ? '/dashboard' : '/home';
  const rightContent = (
    <div className="flex items-center gap-2">
      {loading ? (
        isPublicPage ? (
          <div className="h-8 w-36 animate-pulse rounded-lg bg-accent-lighter dark:bg-navy-light" />
        ) : (
          <div className="size-8 animate-pulse rounded-lg bg-accent-lighter dark:bg-navy-light" />
        )
      ) : user ? (
        isPublicPage ? (
          <Link href={homeHref} className={buttonVariants({ size: 'sm', variant: 'primary' })}>
            {t('nav.dashboard')}
          </Link>
        ) : (
          <>
            <UserMenu
              user={session?.user}
              onSettings={() => router.push('/settings')}
              onLogout={handleLogout}
            />
          </>
        )
      ) : (
        <>
          <Link href="/login" className={buttonVariants({ size: 'sm', variant: 'ghost' })}>
            {t('nav.login')}
          </Link>
          <Link href="/signup" className={buttonVariants({ size: 'sm', variant: 'primary' })}>
            {t('nav.signup')}
          </Link>
        </>
      )}
    </div>
  );

  const isHome = pathname === '/home';

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar logo="Living with Deliberate Intention" logoHref="/" links={links} rightContent={rightContent} />
      <main className={`relative flex flex-1 w-full ${isHome ? 'overflow-x-clip' : ''}`}>{children}</main>
      {isUserRoute && user ? <HelpChat /> : null}
    </div>
  );
}
