/**
 * Optional marketing / app host split, like notion.com and app.notion.com.
 *
 * Set both NEXT_PUBLIC_SITE_ORIGIN (https://qhrt.com) and NEXT_PUBLIC_APP_ORIGIN
 * (https://app.qhrt.com) to turn it on. With either unset, every page is served
 * from whatever host the request used, as before.
 */

const MARKETING_PATHS = new Set([
  '/',
  '/pricing',
  '/about',
  '/faq',
  '/contact',
  '/terms',
  '/privacy',
  '/testimonials',
  '/right-for-me',
]);

const APP_PREFIXES = [
  '/home',
  '/assessments',
  '/lessons',
  '/diary',
  '/journal',
  '/onboarding',
  '/starting-out',
  '/modules',
  '/breathe',
  '/wind-down',
  '/pause',
  '/practice',
  '/listen',
  '/profile',
  '/reflection',
  '/packages',
  '/settings',
  '/dashboard',
  '/content',
  '/users',
  '/analytics',
  '/admins',
  '/activity',
  '/your-activity',
  '/messages',
  '/announcements',
  '/broadcasts',
  '/moderation',
  '/offers',
  '/platform',
  '/site-content',
  '/maintenance',
  '/login',
  '/signup',
  '/reset-password',
  '/auth',
];

function originOf(value: string | undefined): URL | null {
  const raw = value?.trim();
  if (!raw) return null;
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}

export type SplitHosts = { site: URL; app: URL };

export function splitHosts(): SplitHosts | null {
  const site = originOf(process.env.NEXT_PUBLIC_SITE_ORIGIN);
  const app = originOf(process.env.NEXT_PUBLIC_APP_ORIGIN);
  if (!site || !app || site.host === app.host) return null;
  return { site, app };
}

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isMarketingPath(pathname: string): boolean {
  const trimmed = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;
  return MARKETING_PATHS.has(trimmed);
}

export function isAppPath(pathname: string): boolean {
  return APP_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix));
}

/**
 * Cookie Domain shared by both hosts, so a session made on app.qhrt.com is also
 * visible on qhrt.com. AUTH_COOKIE_DOMAIN overrides the derived value.
 */
export function sharedCookieDomain(): string | undefined {
  const configured = process.env.AUTH_COOKIE_DOMAIN?.trim();
  if (configured) return configured;
  const hosts = splitHosts();
  if (!hosts) return undefined;
  const site = hosts.site.hostname.replace(/^www\./, '');
  const app = hosts.app.hostname;
  if (app === site || app.endsWith(`.${site}`)) return site;
  return undefined;
}
