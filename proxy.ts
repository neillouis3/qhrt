import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  canadaGateMessage,
  isCanadaBlocked,
  isGeoExemptPath,
  safeNextPath,
  UNAVAILABLE_PATH,
} from '@/lib/geo';
import { requestHostOrigin } from '@/lib/appOrigin';
import { isAppPath, isMarketingPath, splitHosts } from '@/lib/hosts';
import {
  createRequestClient,
  hasSupabaseAuthCookie,
  supabaseServer,
} from '@/lib/supabaseClient';

function canadaUnavailableRedirect(request: NextRequest) {
  const dest = request.nextUrl.clone();
  dest.pathname = UNAVAILABLE_PATH;
  dest.search = '';
  const next = safeNextPath(`${request.nextUrl.pathname}${request.nextUrl.search}`);
  if (next !== '/') dest.searchParams.set('next', next);
  const response = NextResponse.redirect(dest);
  response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return response;
}

function splitHostRedirect(request: NextRequest): NextResponse | null {
  const hosts = splitHosts();
  const { pathname, search } = request.nextUrl;
  if (!hosts || pathname.startsWith('/api/') || isGeoExemptPath(pathname)) return null;

  const current = requestHostOrigin(request);
  const host = current ? new URL(current).host : request.nextUrl.host;

  if (host === hosts.site.host && isAppPath(pathname)) {
    return NextResponse.redirect(new URL(`${pathname}${search}`, hosts.app));
  }
  if (host === hosts.app.host && pathname === '/') {
    return NextResponse.redirect(
      hasSupabaseAuthCookie(request) ? new URL('/home', hosts.app) : new URL('/', hosts.site)
    );
  }
  if (host === hosts.app.host && isMarketingPath(pathname)) {
    return NextResponse.redirect(new URL(`${pathname}${search}`, hosts.site));
  }
  return null;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const blockedInCanada = await isCanadaBlocked(request);

  if (pathname === '/robots.txt') {
    if (blockedInCanada) {
      return new NextResponse('User-agent: *\nDisallow: /\n', {
        status: 200,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'X-Robots-Tag': 'noindex, nofollow',
        },
      });
    }
    return NextResponse.next();
  }

  if (
    pathname.startsWith('/_next/') ||
    /\.(?:ico|png|jpg|jpeg|svg|webp|gif|txt|woff2?)$/.test(pathname)
  ) {
    return NextResponse.next();
  }

  if (blockedInCanada && !isGeoExemptPath(pathname)) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: canadaGateMessage() }, { status: 403 });
    }
    return canadaUnavailableRedirect(request);
  }

  const hostRedirect = splitHostRedirect(request);
  if (hostRedirect) return hostRedirect;

  // Skip API routes and static files — they don't need session checks.
  if (pathname.startsWith('/api/')) {
    return NextResponse.next();
  }

  const isAdminRoute =
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/content') ||
    pathname.startsWith('/users') ||
    pathname.startsWith('/analytics');
  const isUserRoute =
    pathname.startsWith('/home') ||
    pathname.startsWith('/assessments') ||
    pathname.startsWith('/lessons') ||
    pathname.startsWith('/diary') ||
    pathname.startsWith('/journal') ||
    pathname.startsWith('/onboarding') ||
    pathname.startsWith('/starting-out') ||
    pathname.startsWith('/modules') ||
    pathname.startsWith('/breathe') ||
    pathname.startsWith('/wind-down') ||
    pathname.startsWith('/pause') ||
    pathname.startsWith('/practice') ||
    pathname.startsWith('/profile') ||
    pathname.startsWith('/reflection') ||
    pathname.startsWith('/packages');
  const isSettingsRoute = pathname.startsWith('/settings');
  const isAuthRoute =
    pathname === '/login' || pathname === '/signup' || pathname === '/reset-password';

  if (pathname === '/readiness' || pathname.startsWith('/readiness/')) {
    const dest = hasSupabaseAuthCookie(request) ? '/home' : '/signup';
    return NextResponse.redirect(new URL(dest, request.url));
  }

  if (!isAdminRoute && !isUserRoute && !isSettingsRoute && !isAuthRoute) {
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const supabase = createRequestClient(request, (cookies) => {
    cookies.forEach(({ name, value }) => request.cookies.set(name, value));
    response = NextResponse.next({ request });
    cookies.forEach(({ name, value, options }) => {
      response.cookies.set(name, value, options);
    });
  });

  const user = hasSupabaseAuthCookie(request)
    ? (await supabase.auth.getUser()).data.user
    : null;
  const isAuthenticated = !!user;
  const needsRole =
    (isAdminRoute && isAuthenticated) ||
    (isUserRoute && isAuthenticated) ||
    (isAuthRoute && isAuthenticated);

  // Fetch role from public.user_roles table (server-side verified) — at most once per request
  let role: string | null = null;
  if (needsRole && user) {
    const { data: roleData } = await supabaseServer
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .single();
    role = roleData?.role ?? null;
  }

  // Protect admin routes
  if (isAdminRoute) {
    if (!isAuthenticated) {
      return NextResponse.redirect(new URL('/login', request.url));
    }

    if (role !== 'admin') {
      return NextResponse.redirect(new URL('/home', request.url));
    }
  }

  // Protect user routes
  if (isUserRoute) {
    if (!isAuthenticated) {
      return NextResponse.redirect(new URL('/login', request.url));
    }

    // Admins get redirected to dashboard
    if (role === 'admin') {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
  }

  if (isSettingsRoute && !isAuthenticated) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // Redirect authenticated users away from auth pages
  if (isAuthRoute && isAuthenticated) {
    if (pathname === '/reset-password') {
      return response;
    }
    if (pathname === '/login' || role === 'admin') {
      const redirectUrl = role === 'admin' ? '/dashboard' : '/home';
      return NextResponse.redirect(new URL(redirectUrl, request.url));
    }

    const { data: progress } = await supabaseServer
      .from('user_progress')
      .select('intake_completed')
      .eq('user_id', user.id)
      .maybeSingle();

    if (progress?.intake_completed) {
      return NextResponse.redirect(new URL('/home', request.url));
    }

    return response;
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};

// Alias for backwards compatibility just in case because middleware convention is now deprecated.
export const middleware = proxy;
