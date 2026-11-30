'use client';

import {
  Suspense,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import type { IconSvgElement } from '@hugeicons/react';
import {
  ArrowDown01Icon,
  BookOpen01Icon,
  Cancel01Icon,
  Activity01Icon,
  ChartHistogramIcon,
  DashboardSquare01Icon,
  Mail01Icon,
  Megaphone01Icon,
  Menu01Icon,
  CheckListIcon,
  CheckmarkBadge01Icon,
  Notification03Icon,
  PencilEdit02Icon,
  SaleTag01Icon,
  Search01Icon,
  SecurityLockIcon,
  Settings02Icon,
  SidebarLeftIcon,
  UserIcon,
  UserMultiple02Icon,
} from '@hugeicons/core-free-icons';
import { AccountMenu } from '@/components/nav/UserMenu';
import Logo from '@/components/ui/Logo';
import {
  contentHref,
  resolveContentRoute,
  type ContentSectionKey,
} from '@/components/admin/content/sidebarConfig';
import type { TabKey } from '@/components/admin/content/types';
import { userLogLabel } from '@/components/admin/users/userLogPaths';
import { adminAccountSection, isAdminAccountPath } from '@/lib/adminAccountPaths';

export function isAdminPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return (
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/content') ||
    pathname.startsWith('/users') ||
    pathname.startsWith('/admins') ||
    pathname.startsWith('/activity') ||
    pathname.startsWith('/your-activity') ||
    pathname.startsWith('/analytics') ||
    pathname.startsWith('/messages') ||
    PLATFORM_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`)) ||
    isAdminAccountPath(pathname)
  );
}

const PLATFORM_PATHS = ['/announcements', '/broadcasts', '/moderation', '/offers', '/platform'];

export function AdminPage({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex w-full min-w-0 flex-1 flex-col gap-6 px-5 py-6 lg:px-7 lg:py-7 ${className ?? ''}`}
    >
      {children}
    </div>
  );
}

type NavChild = { href: string; label: string; tab: TabKey };

type NavEntry = {
  href: string;
  label: string;
  icon: IconSvgElement;
  match: (pathname: string) => boolean;
  children?: NavChild[];
  ownerOnly?: boolean;
};

const CONTENT_SECTION: ContentSectionKey = 'assessment-engine';

const CONTENT_CHILDREN: NavChild[] = [
  { href: contentHref(CONTENT_SECTION, 'general'), label: 'Library', tab: 'general' },
  { href: contentHref(CONTENT_SECTION, 'modules'), label: 'Modules', tab: 'modules' },
  { href: contentHref(CONTENT_SECTION, 'presentations'), label: 'Presentations', tab: 'presentations' },
  {
    href: contentHref(CONTENT_SECTION, 'assessment-builder'),
    label: 'Questionnaires',
    tab: 'assessment-builder',
  },
  {
    href: contentHref(CONTENT_SECTION, 'reflection-themes'),
    label: 'Theme',
    tab: 'reflection-themes',
  },
];

const NAV_GROUPS: { label: string; items: NavEntry[] }[] = [
  {
    label: 'Overview',
    items: [
      {
        href: '/dashboard',
        label: 'Dashboard',
        icon: DashboardSquare01Icon,
        match: (pathname) => pathname === '/dashboard' || pathname.startsWith('/dashboard/'),
      },
      {
        href: '/analytics',
        label: 'Insights',
        icon: ChartHistogramIcon,
        match: (pathname) => pathname === '/analytics',
      },
      {
        href: '/your-activity',
        label: 'Your activity',
        icon: Activity01Icon,
        match: (pathname) => pathname === '/your-activity' || pathname.startsWith('/your-activity/'),
      },
    ],
  },
  {
    label: 'Manage',
    items: [
      {
        href: '/users',
        label: 'Users',
        icon: UserMultiple02Icon,
        ownerOnly: true,
        match: (pathname) => pathname === '/users' || pathname.startsWith('/users/'),
      },
      {
        href: '/messages',
        label: 'Messages',
        icon: Mail01Icon,
        match: (pathname) => pathname === '/messages' || pathname.startsWith('/messages/'),
      },
      {
        href: '/analytics/journal',
        label: 'Journal',
        icon: PencilEdit02Icon,
        match: (pathname) => pathname === '/analytics/journal' || pathname.startsWith('/analytics/journal/'),
      },
      {
        href: '/content',
        label: 'Content',
        icon: BookOpen01Icon,
        match: (pathname) => pathname === '/content' || pathname.startsWith('/content/'),
        children: CONTENT_CHILDREN,
      },
      {
        href: '/admins',
        label: 'Admins',
        icon: SecurityLockIcon,
        ownerOnly: true,
        match: (pathname) => pathname === '/admins' || pathname.startsWith('/admins/'),
      },
      {
        href: '/activity',
        label: 'Activity',
        icon: CheckListIcon,
        ownerOnly: true,
        match: (pathname) => pathname === '/activity' || pathname.startsWith('/activity/'),
      },
    ],
  },
  {
    label: 'Platform',
    items: [
      {
        href: '/announcements',
        label: 'Announcements',
        icon: Megaphone01Icon,
        match: (pathname) => pathname === '/announcements' || pathname.startsWith('/announcements/'),
      },
      {
        href: '/broadcasts',
        label: 'Broadcasts',
        icon: Notification03Icon,
        ownerOnly: true,
        match: (pathname) => pathname === '/broadcasts' || pathname.startsWith('/broadcasts/'),
      },
      {
        href: '/moderation',
        label: 'Moderation',
        icon: CheckmarkBadge01Icon,
        match: (pathname) => pathname === '/moderation' || pathname.startsWith('/moderation/'),
      },
      {
        href: '/offers',
        label: 'Pricing',
        icon: SaleTag01Icon,
        ownerOnly: true,
        match: (pathname) => pathname === '/offers' || pathname.startsWith('/offers/'),
      },
      {
        href: '/platform',
        label: 'Platform settings',
        icon: Settings02Icon,
        ownerOnly: true,
        match: (pathname) => pathname === '/platform' || pathname.startsWith('/platform/'),
      },
    ],
  },
];

const PLATFORM_CRUMBS: { path: string; label: string; icon: IconSvgElement }[] = [
  { path: '/announcements', label: 'Announcements', icon: Megaphone01Icon },
  { path: '/broadcasts', label: 'Broadcasts', icon: Notification03Icon },
  { path: '/moderation', label: 'Moderation', icon: CheckmarkBadge01Icon },
  { path: '/offers', label: 'Pricing', icon: SaleTag01Icon },
  { path: '/platform', label: 'Platform settings', icon: Settings02Icon },
];

function contentTabFromPath(pathname: string, searchParams: { get(name: string): string | null }): TabKey | null {
  if (!pathname.startsWith('/content')) return null;
  if (pathname.startsWith('/content/modules')) return 'modules';
  if (pathname.startsWith('/content/workbooks')) return 'workbooks';
  if (pathname.startsWith('/content/assessments')) return 'assessment-builder';
  if (pathname.startsWith('/content/reflection')) return 'reflection-themes';
  return resolveContentRoute(searchParams).tab;
}

const SIDEBAR_COMPACT_KEY = 'qhrt-admin-sidebar-compact';

function navLinkClass(active: boolean, compact = false) {
  if (compact) {
    return `flex size-9 items-center justify-center rounded-lg transition-colors ${
      active
        ? 'bg-foreground/8 text-foreground'
        : 'text-muted hover:bg-foreground/5 hover:text-foreground'
    }`;
  }
  return `flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
    active
      ? 'bg-foreground/8 text-foreground'
      : 'text-muted hover:bg-foreground/5 hover:text-foreground'
  }`;
}

function NavFolder({
  item,
  inSection,
  activeChild,
  onNavigate,
  compact,
}: {
  item: NavEntry;
  inSection: boolean;
  activeChild: TabKey | null;
  onNavigate?: () => void;
  compact?: boolean;
}) {
  const panelId = useId();
  const [open, setOpen] = useState(inSection);

  useEffect(() => {
    if (inSection) setOpen(true);
  }, [inSection]);

  const children = item.children ?? [];

  if (compact) {
    return (
      <Link
        href={item.href}
        onClick={onNavigate}
        title={item.label}
        aria-label={item.label}
        aria-current={inSection ? 'page' : undefined}
        className={navLinkClass(inSection, true)}
      >
        <HugeiconsIcon icon={item.icon} size={16} strokeWidth={1.5} />
      </Link>
    );
  }

  return (
    <div className="flex flex-col">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-foreground/5 ${
          inSection ? 'text-foreground' : 'text-muted hover:text-foreground'
        }`}
      >
        <HugeiconsIcon icon={item.icon} size={16} strokeWidth={1.5} className="shrink-0" />
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          size={14}
          strokeWidth={1.5}
          className={`shrink-0 text-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      <div
        id={panelId}
        className={`grid transition-[grid-template-rows] duration-200 ease-out ${
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
        }`}
      >
        <div className="min-h-0 overflow-hidden" inert={open ? undefined : true}>
          <div className="mt-0.5 flex flex-col gap-0.5 pb-1 pl-[2.375rem] pr-0.5">
            {children.map((child) => {
              const active = activeChild === child.tab;
              return (
                <Link
                  key={child.tab}
                  href={child.href}
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  className={`rounded-lg px-2.5 py-1.5 text-sm transition-colors ${
                    active
                      ? 'bg-foreground/8 text-foreground'
                      : 'text-muted hover:bg-foreground/5 hover:text-foreground'
                  }`}
                >
                  {child.label}
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function AdminNav({ onNavigate, compact }: { onNavigate?: () => void; compact?: boolean }) {
  const pathname = usePathname() ?? '';
  const searchParams = useSearchParams();
  const activeContentTab = contentTabFromPath(pathname, searchParams);
  const [tier, setTier] = useState<number | null>(null);
  const [badges, setBadges] = useState<Record<string, number>>({});
  const onModeration = pathname.startsWith('/moderation');

  useEffect(() => {
    let cancelled = false;
    void fetch('/api/admin/moderation?count=1')
      .then((res) => (res.ok ? res.json() : { pending: 0 }))
      .then((json) => {
        if (!cancelled) setBadges((current) => ({ ...current, '/moderation': Number(json.pending) || 0 }));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [onModeration]);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      void fetch('/api/admin/support?count=1', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : { waiting: 0 }))
        .then((json) => {
          if (!cancelled) setBadges((current) => ({ ...current, '/messages': Number(json.waiting) || 0 }));
        })
        .catch(() => undefined);
    load();
    const timer = window.setInterval(load, 60_000);
    window.addEventListener('qhrt:support-changed', load);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener('qhrt:support-changed', load);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetch('/api/admin/me')
      .then((res) => res.json())
      .then((json) => {
        if (!cancelled) setTier(json.tier === 1 ? 1 : 0);
      })
      .catch(() => {
        if (!cancelled) setTier(0);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <nav
      aria-label="Admin"
      className={`flex min-h-0 flex-1 flex-col overflow-y-auto ${compact ? 'items-center gap-1' : 'gap-6'}`}
    >
      {NAV_GROUPS.map((group) => (
        <div key={group.label} className={`flex flex-col ${compact ? 'items-center gap-1' : 'gap-1'}`}>
          {compact ? null : (
            <Typography type="body-xs" color="muted" className="px-2.5 pb-1 uppercase tracking-wide">
              {group.label}
            </Typography>
          )}
          {group.items.filter((item) => tier !== 1 || !item.ownerOnly).map((item) => {
            const active = item.match(pathname);
            if (item.children) {
              return (
                <NavFolder
                  key={item.href}
                  item={item}
                  inSection={active}
                  activeChild={activeContentTab}
                  onNavigate={onNavigate}
                  compact={compact}
                />
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                title={compact ? item.label : undefined}
                aria-label={compact ? item.label : undefined}
                aria-current={active ? 'page' : undefined}
                className={navLinkClass(active, compact)}
              >
                <HugeiconsIcon icon={item.icon} size={16} strokeWidth={1.5} className="shrink-0" />
                {compact ? null : <span className="min-w-0 flex-1 truncate">{item.label}</span>}
                {!compact && badges[item.href] ? (
                  <span className="shrink-0 rounded-full bg-warning/20 px-1.5 text-[11px] leading-4 tabular-nums text-foreground">
                    {badges[item.href]}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function AdminFooter({ compact }: { compact?: boolean }) {
  return (
    <div className={`mt-auto flex flex-col pt-6 ${compact ? 'items-center' : ''}`}>
      <AccountMenu variant="sidebar" compact={compact} />
    </div>
  );
}

function CompactToggle({ compact, onToggle }: { compact: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-label={compact ? 'Expand sidebar' : 'Compact sidebar'}
      aria-pressed={compact}
      onClick={onToggle}
      className="flex size-8 items-center justify-center rounded-lg text-muted hover:bg-foreground/5 hover:text-foreground"
    >
      <HugeiconsIcon icon={SidebarLeftIcon} size={18} strokeWidth={1.5} />
    </button>
  );
}

function SidebarBody({
  onNavigate,
  compact = false,
  onToggleCompact,
  searchRef,
  onExpandSearch,
}: {
  onNavigate?: () => void;
  compact?: boolean;
  onToggleCompact?: () => void;
  searchRef?: RefObject<HTMLInputElement | null>;
  onExpandSearch?: () => void;
}) {
  return (
    <>
      <div className={compact ? 'flex flex-col items-center gap-2 pb-4' : 'pb-5'}>
        {onToggleCompact ? (
          <div className={compact ? '' : 'mb-3 flex items-center'}>
            <CompactToggle compact={compact} onToggle={onToggleCompact} />
          </div>
        ) : null}
        {compact ? (
          onExpandSearch || onToggleCompact ? (
            <button
              type="button"
              aria-label="Search or ask"
              title="Search or ask"
              onClick={onExpandSearch ?? onToggleCompact}
              className={navLinkClass(false, true)}
            >
              <HugeiconsIcon icon={Search01Icon} size={16} strokeWidth={1.5} />
            </button>
          ) : null
        ) : (
          <Suspense fallback={<div className="h-9 animate-pulse rounded-xl bg-default/40" />}>
            <AdminSearch onNavigate={onNavigate} inputRef={searchRef} />
          </Suspense>
        )}
      </div>
      <Suspense fallback={<div className="min-h-0 flex-1" />}>
        <AdminNav onNavigate={onNavigate} compact={compact} />
      </Suspense>
      <AdminFooter compact={compact} />
    </>
  );
}

function useIsMac() {
  return useSyncExternalStore(
    () => () => undefined,
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => false
  );
}

function AdminSearch({
  onNavigate,
  inputRef,
}: {
  onNavigate?: () => void;
  inputRef?: RefObject<HTMLInputElement | null>;
}) {
  const pathname = usePathname() ?? '';
  const searchParams = useSearchParams();
  const router = useRouter();
  const isMac = useIsMac();
  const [query, setQuery] = useState(
    pathname.startsWith('/users') ? (searchParams.get('q') ?? '') : ''
  );

  return (
    <form
      className="min-w-0"
      onSubmit={(event) => {
        event.preventDefault();
        const next = query.trim();
        router.push(next ? `/users?q=${encodeURIComponent(next)}` : '/users');
        onNavigate?.();
      }}
    >
      <label className="flex h-9 w-full min-w-0 cursor-text items-center gap-2 rounded-xl bg-default/40 px-3">
        <span className="sr-only">Search or ask</span>
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search or ask"
          className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted"
        />
        <kbd className="hidden shrink-0 rounded-md bg-background px-1.5 py-0.5 text-[11px] leading-none text-muted sm:inline">
          {isMac ? '⌘K' : 'Ctrl+K'}
        </kbd>
      </label>
    </form>
  );
}

type Crumb = {
  href?: string;
  label: string;
  icon?: IconSvgElement;
  logo?: boolean;
};

function moduleIdFromPath(
  pathname: string,
  searchParams?: { get(name: string): string | null }
): string | null {
  const parts = pathname.split('/').filter(Boolean);
  if (parts[0] === 'content' && parts[1] === 'modules') {
    const id = parts[2];
    if (id && id !== 'new') return id;
  }
  if (parts[0] === 'content' && parts[1] === 'assessments') {
    const id = searchParams?.get('module')?.trim();
    if (id) return id;
  }
  return null;
}

function assessmentIdFromPath(pathname: string): string | null {
  const parts = pathname.split('/').filter(Boolean);
  if (parts[0] !== 'content' || parts[1] !== 'assessments' || !parts[2]) return null;
  return parts[2];
}

function themeIdFromPath(pathname: string): string | null {
  const parts = pathname.split('/').filter(Boolean);
  if (parts[0] !== 'content' || parts[1] !== 'reflection-themes' || !parts[2]) return null;
  return parts[2];
}

function crumbsFromRoute(
  pathname: string,
  searchParams: { get(name: string): string | null },
  moduleTitle?: string | null,
  themeTitle?: string | null,
  userTitle?: string | null
): Crumb[] {
  const crumbs: Crumb[] = [{ href: '/dashboard', label: 'QHRT', logo: true }];
  const contentTab = contentTabFromPath(pathname, searchParams);
  const contentChild = CONTENT_CHILDREN.find((child) => child.tab === contentTab);

  if (pathname.startsWith('/dashboard/needs-a-look')) {
    crumbs.push({ href: '/dashboard', label: 'Dashboard', icon: DashboardSquare01Icon });
    crumbs.push({ label: 'Needs a look' });
    return crumbs;
  }
  if (pathname.startsWith('/dashboard')) {
    crumbs.push({ label: 'Dashboard', icon: DashboardSquare01Icon });
    return crumbs;
  }
  if (pathname.startsWith('/messages')) {
    crumbs.push({ label: 'Messages', icon: Mail01Icon });
    return crumbs;
  }
  if (pathname.startsWith('/analytics/journal')) {
    crumbs.push({ label: 'Journal', icon: PencilEdit02Icon });
    return crumbs;
  }
  if (pathname.startsWith('/analytics')) {
    crumbs.push({ label: 'Insights', icon: ChartHistogramIcon });
    return crumbs;
  }
  if (pathname.startsWith('/your-activity')) {
    crumbs.push({ label: 'Your activity', icon: Activity01Icon });
    return crumbs;
  }
  if (pathname.startsWith('/users')) {
    const parts = pathname.split('/').filter(Boolean);
    const userId = parts[1];
    const logLabel =
      parts[2] === 'intake' ? 'Intake' : parts[2] === 'billing' ? 'Billing' : userLogLabel(parts[2] ?? '');
    crumbs.push({ href: userId ? '/users' : undefined, label: 'Users', icon: UserMultiple02Icon });
    if (userId && userTitle) crumbs.push({ href: logLabel ? `/users/${userId}` : undefined, label: userTitle });
    if (logLabel) crumbs.push({ label: logLabel });
    return crumbs;
  }
  if (pathname.startsWith('/admins')) {
    crumbs.push({ label: 'Admins', icon: SecurityLockIcon });
    return crumbs;
  }
  if (pathname.startsWith('/activity')) {
    crumbs.push({ label: 'Activity', icon: CheckListIcon });
    return crumbs;
  }
  const platformCrumb = PLATFORM_CRUMBS.find(
    (item) => pathname === item.path || pathname.startsWith(`${item.path}/`)
  );
  if (platformCrumb) {
    crumbs.push({ label: platformCrumb.label, icon: platformCrumb.icon });
    return crumbs;
  }
  const accountSection = adminAccountSection(pathname);
  if (accountSection) {
    const label =
      accountSection === 'account'
        ? 'Account'
        : accountSection.charAt(0).toUpperCase() + accountSection.slice(1);
    crumbs.push({ href: '/settings/account', label: 'Settings' });
    crumbs.push({ label, icon: UserIcon });
    return crumbs;
  }
  if (pathname.startsWith('/content')) {
    crumbs.push({ href: '/content', label: 'Content', icon: BookOpen01Icon });
    const pathParts = pathname.split('/').filter(Boolean);
    const buildingQuestionnaire = pathParts[1] === 'assessments' && Boolean(pathParts[2]);
    if (contentChild && !buildingQuestionnaire) {
      crumbs.push({ href: contentChild.href, label: contentChild.label });
    }
    if (contentTab === 'general') {
      const view = searchParams.get('view');
      if (view === 'drafts') crumbs.push({ label: 'All drafts' });
      if (view === 'recent') crumbs.push({ label: 'All content' });
    }

    const parts = pathname.split('/').filter(Boolean);
    if (parts[1] === 'modules' && parts[2] === 'new') {
      crumbs.push({ label: 'New' });
    } else if (parts[1] === 'modules' && parts[3] === 'lessons') {
      if (moduleTitle) crumbs.push({ href: `/content/modules/${parts[2]}`, label: moduleTitle });
      const creating = parts[4] === 'new';
      const presentation = searchParams.get('type') === 'presentation';
      crumbs.push({
        label: creating ? (presentation ? 'New presentation' : 'New chapter') : 'Chapter',
      });
    } else if (parts[1] === 'modules' && parts[2]) {
      if (moduleTitle) crumbs.push({ label: moduleTitle });
    } else if (parts[1] === 'workbooks' && parts[2]) {
      crumbs.push({ label: 'Edit' });
    } else if (parts[1] === 'assessments' && parts[2]) {
      const hostId = searchParams.get('module')?.trim();
      if (moduleTitle) {
        crumbs.push({
          href: hostId ? `/content/modules/${hostId}` : undefined,
          label: moduleTitle,
        });
      }
      crumbs.push({ label: 'New questionnaire' });
    } else if (parts[1] === 'reflection-themes' && parts[2] && themeTitle) {
      crumbs.push({ label: themeTitle });
    }
    return crumbs;
  }

  crumbs.push({ label: 'Admin' });
  return crumbs;
}

function AdminBreadcrumbs() {
  const pathname = usePathname() ?? '';
  const searchParams = useSearchParams();
  const routeModuleId = moduleIdFromPath(pathname, searchParams);
  const assessmentId = assessmentIdFromPath(pathname);
  const themeId = themeIdFromPath(pathname);
  const themeLocale = searchParams.get('locale')?.trim() || 'en';
  const [moduleTitle, setModuleTitle] = useState<string | null>(null);
  const [themeTitle, setThemeTitle] = useState<string | null>(null);
  const [userTitle, setUserTitle] = useState<string | null>(null);
  const userId = pathname.split('/').filter(Boolean)[0] === 'users' ? pathname.split('/').filter(Boolean)[1] ?? null : null;
  const [hostModuleId, setHostModuleId] = useState<string | null>(routeModuleId);

  useEffect(() => {
    let cancelled = false;
    void fetch('/api/admin/modules')
      .then((res) => res.json())
      .then((json) => {
        if (cancelled) return;
        const modules = (json.modules ?? []) as {
          id: string;
          title: string;
          lessons?: { assessmentId: string | null }[];
        }[];
        let id = routeModuleId;
        if (!id && assessmentId === 'new') {
          id = sessionStorage.getItem('qhrt-assessment-module:new')?.trim() || null;
        }
        if (!id && assessmentId && assessmentId !== 'new') {
          id = sessionStorage.getItem(`qhrt-assessment-module:${assessmentId}`)?.trim() || null;
        }
        if (!id && assessmentId && assessmentId !== 'new') {
          id =
            modules.find((item) => item.lessons?.some((lesson) => lesson.assessmentId === assessmentId))?.id ??
            null;
        }
        const found = modules.find((item) => item.id === id);
        setHostModuleId(id);
        setModuleTitle(found?.title?.trim() || null);
      })
      .catch(() => {
        if (!cancelled) {
          setHostModuleId(routeModuleId);
          setModuleTitle(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [routeModuleId, assessmentId]);

  useEffect(() => {
    if (!themeId) {
      setThemeTitle(null);
      return;
    }
    let cancelled = false;
    void fetch(`/api/admin/reflection-themes?locale=${encodeURIComponent(themeLocale)}`, { credentials: 'same-origin' })
      .then((res) => res.json())
      .then((json) => {
        if (cancelled) return;
        const themes = (json.themes ?? []) as { id: string; label: string }[];
        setThemeTitle(themes.find((theme) => theme.id === themeId)?.label?.trim() || null);
      })
      .catch(() => {
        if (!cancelled) setThemeTitle(null);
      });
    return () => {
      cancelled = true;
    };
  }, [themeId, themeLocale]);

  useEffect(() => {
    if (!userId) {
      setUserTitle(null);
      return;
    }
    let cancelled = false;
    void fetch(`/api/admin/users/${userId}`)
      .then((res) => res.json())
      .then((json) => {
        if (cancelled) return;
        const profile = json.profile as { name?: string; email?: string } | undefined;
        setUserTitle(profile?.name?.trim() || profile?.email?.trim() || null);
      })
      .catch(() => {
        if (!cancelled) setUserTitle(null);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const crumbs = crumbsFromRoute(
    pathname,
    hostModuleId ? { get: (name: string) => (name === 'module' ? hostModuleId : searchParams.get(name)) } : searchParams,
    moduleTitle,
    themeTitle,
    userTitle
  );

  return (
    <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
      <ol className="flex min-w-0 items-center gap-1.5 text-sm">
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1;
          const inner = (
            <span className="flex min-w-0 items-center gap-1.5">
              {crumb.logo ? <Logo className="h-5 w-5" decorative /> : null}
              {crumb.icon ? (
                <HugeiconsIcon icon={crumb.icon} size={15} strokeWidth={1.5} className="shrink-0" />
              ) : null}
              <span className={last ? 'truncate text-foreground' : 'truncate'}>{crumb.label}</span>
            </span>
          );

          return (
            <li key={`${crumb.label}-${index}`} className="flex min-w-0 items-center gap-1.5">
              {index > 0 ? (
                <span className="shrink-0 text-muted/50" aria-hidden>
                  /
                </span>
              ) : null}
              {last || !crumb.href ? (
                <span className="min-w-0 text-foreground">{inner}</span>
              ) : (
                <Link
                  href={crumb.href}
                  className="min-w-0 text-muted transition-colors hover:text-foreground"
                >
                  {inner}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [compact, setCompact] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const focusSearch = useRef(false);
  const compactRef = useRef(compact);
  const compactBeforeBuilder = useRef<boolean | null>(null);
  compactRef.current = compact;

  useEffect(() => {
    setCompact(window.localStorage.getItem(SIDEBAR_COMPACT_KEY) === '1');
  }, []);

  useEffect(() => {
    const onBuilder = (event: Event) => {
      const open = Boolean((event as CustomEvent<boolean>).detail);
      if (open) {
        if (compactBeforeBuilder.current === null) compactBeforeBuilder.current = compactRef.current;
        setCompact(true);
        return;
      }
      if (compactBeforeBuilder.current === null) return;
      setCompact(compactBeforeBuilder.current);
      compactBeforeBuilder.current = null;
    };
    window.addEventListener('qhrt-presentation-builder', onBuilder);
    return () => window.removeEventListener('qhrt-presentation-builder', onBuilder);
  }, []);

  const toggleCompact = () => {
    setCompact((value) => {
      const next = !value;
      window.localStorage.setItem(SIDEBAR_COMPACT_KEY, next ? '1' : '0');
      return next;
    });
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      if (compact) {
        focusSearch.current = true;
        setCompact(false);
        window.localStorage.setItem(SIDEBAR_COMPACT_KEY, '0');
        return;
      }
      searchRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [compact]);

  useEffect(() => {
    if (compact || !focusSearch.current) return;
    focusSearch.current = false;
    searchRef.current?.focus();
  }, [compact]);

  return (
    <div className="flex h-svh w-full overflow-hidden bg-background">
      <aside
        className={`hidden h-full shrink-0 flex-col overflow-y-auto overflow-x-hidden bg-default/20 py-5 transition-[width] duration-200 ease-out lg:flex ${
          compact ? 'w-14 px-2' : 'w-[var(--admin-sidebar-width)] px-3'
        }`}
      >
        <SidebarBody
          compact={compact}
          onToggleCompact={toggleCompact}
          searchRef={searchRef}
          onExpandSearch={() => {
            focusSearch.current = true;
            setCompact(false);
            window.localStorage.setItem(SIDEBAR_COMPACT_KEY, '0');
          }}
        />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-foreground/20"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative flex h-full w-[min(20rem,86vw)] flex-col bg-background px-3 py-5">
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileOpen(false)}
                className="flex size-8 items-center justify-center rounded-lg text-muted hover:bg-foreground/5 hover:text-foreground"
              >
                <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={1.5} />
              </button>
            </div>
            <SidebarBody onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="z-40 flex h-[var(--app-navbar-height)] shrink-0 items-center gap-3 bg-background px-4 lg:px-6">
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setMobileOpen(true)}
            className="flex size-8 shrink-0 items-center justify-center rounded-lg text-foreground hover:bg-foreground/5 lg:hidden"
          >
            <HugeiconsIcon icon={Menu01Icon} size={18} strokeWidth={1.5} />
          </button>
          <Suspense
            fallback={
              <div className="min-w-0 flex-1">
                <div className="h-5 w-48 animate-pulse rounded-md bg-default/40" />
              </div>
            }
          >
            <AdminBreadcrumbs />
          </Suspense>
        </header>
        <main className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-auto">{children}</main>
      </div>
    </div>
  );
}
