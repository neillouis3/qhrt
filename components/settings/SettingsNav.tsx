'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { Input, Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDown01Icon, ArrowUp01Icon } from '@hugeicons/core-free-icons';
import { useLocale } from '@/context/LocaleContext';

export type SettingsTab =
  | 'profile'
  | 'notifications'
  | 'home'
  | 'appearance'
  | 'data'
  | 'help'
  | 'billing';

export type SettingsNavKey =
  | SettingsTab
  | 'billing-packages'
  | 'billing-history'
  | 'billing-payment';

type NavItem = {
  key: SettingsNavKey;
  label: string;
  searchText: string;
  href: string;
  children?: NavItem[];
};

const SETTINGS_NAV_DEFS: {
  groupKey: 'account' | 'access' | 'preferences' | 'support';
  items: { key: SettingsNavKey; href: string; children?: { key: SettingsNavKey; href: string; labelKey: string }[] }[];
}[] = [
  {
    groupKey: 'account',
    items: [
      { key: 'profile', href: '/settings?tab=profile' },
      { key: 'notifications', href: '/settings?tab=notifications' },
      { key: 'data', href: '/settings?tab=data' },
    ],
  },
  {
    groupKey: 'access',
    items: [
      {
        key: 'billing',
        href: '/settings?tab=billing',
        children: [
          { key: 'billing', href: '/settings?tab=billing', labelKey: 'settings.billing.view.overview' },
          {
            key: 'billing-packages',
            href: '/settings?tab=billing&view=packages',
            labelKey: 'settings.billing.view.packages',
          },
          {
            key: 'billing-history',
            href: '/settings?tab=billing&view=history',
            labelKey: 'settings.billing.view.history',
          },
        ],
      },
    ],
  },
  {
    groupKey: 'preferences',
    items: [
      { key: 'home', href: '/settings?tab=home' },
      { key: 'appearance', href: '/settings?tab=appearance' },
    ],
  },
  {
    groupKey: 'support',
    items: [{ key: 'help', href: '/settings?tab=help' }],
  },
];

const ALL_TABS: SettingsTab[] = [
  'profile',
  'notifications',
  'home',
  'appearance',
  'data',
  'help',
  'billing',
];

export function isSettingsTab(value: string | null): value is SettingsTab {
  return value != null && ALL_TABS.includes(value as SettingsTab);
}

export function activeSettingsKey(_pathname: string, tab: string | null, view?: string | null): SettingsNavKey {
  if (tab === 'billing') {
    if (view === 'packages') return 'billing-packages';
    if (view === 'history' || view === 'payment') return 'billing-history';
    return 'billing';
  }
  return isSettingsTab(tab) ? tab : 'profile';
}

function itemLabelKey(key: SettingsNavKey): string {
  if (key === 'billing-packages') return 'settings.billing.view.packages';
  if (key === 'billing-history' || key === 'billing-payment') return 'settings.billing.view.history';
  return `settings.tab.${key}`;
}

function useSettingsGroups(): { label: string; items: NavItem[] }[] {
  const { t } = useLocale();
  return useMemo(
    () =>
      SETTINGS_NAV_DEFS.map((group) => ({
        label: t(`settings.group.${group.groupKey}`),
        items: group.items.map((item) => {
          const label = t(itemLabelKey(item.key));
          const children = item.children?.map((child) => {
            const childLabel = t(child.labelKey);
            return {
              key: child.key,
              href: child.href,
              label: childLabel,
              searchText: `${childLabel} ${label} ${t(`settings.group.${group.groupKey}`)}`.toLowerCase(),
            };
          });
          return {
            key: item.key,
            href: item.href,
            label,
            searchText: `${label} ${children?.map((child) => child.label).join(' ') ?? ''} ${t(`settings.group.${group.groupKey}`)}`.toLowerCase(),
            children,
          };
        }),
      })),
    [t]
  );
}

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      href={item.href}
      className={`block w-full rounded-md px-2 py-1.5 text-left text-sm transition-colors ${
        active ? 'bg-foreground/8 text-foreground' : 'text-muted hover:bg-foreground/5 hover:text-foreground'
      }`}
    >
      {item.label}
    </Link>
  );
}

function NestedGroup({ item, active }: { item: NavItem; active: SettingsNavKey }) {
  const childActive = item.children?.some((child) => child.key === active) ?? false;
  const [open, setOpen] = useState(true);
  const expanded = open || childActive;

  return (
    <div className="flex flex-col">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setOpen((value) => !value)}
        className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm transition-colors ${
          childActive ? 'text-foreground' : 'text-muted hover:bg-foreground/5 hover:text-foreground'
        }`}
      >
        <span>{item.label}</span>
        <HugeiconsIcon
          icon={expanded ? ArrowUp01Icon : ArrowDown01Icon}
          size={14}
          strokeWidth={1.5}
          className="shrink-0 text-muted"
        />
      </button>
      {expanded && item.children ? (
        <div className="flex flex-col pl-3">
          {item.children.map((child) => (
            <NavLink key={`${child.key}-${child.href}`} item={child} active={active === child.key} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default function SettingsNav({ active }: { active: SettingsNavKey }) {
  const groups = useSettingsGroups();
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const visible = groups
    .map((group) => ({
      ...group,
      items: needle
        ? group.items
            .map((item) => {
              const childHits = item.children?.filter((child) => child.searchText.includes(needle));
              if (item.searchText.includes(needle)) return item;
              if (childHits && childHits.length > 0) return { ...item, children: childHits };
              return null;
            })
            .filter((item): item is NavItem => item != null)
        : group.items,
    }))
    .filter((group) => group.items.length > 0);

  const nav = (
    <div className="flex flex-col gap-5">
      <Input
        aria-label="Search settings"
        placeholder="Search settings"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        fullWidth
      />
      {visible.length === 0 ? (
        <Typography type="body-sm" color="muted" className="px-2">
          No matching settings.
        </Typography>
      ) : (
        visible.map((group) => (
          <div key={group.label} className="flex flex-col gap-0.5">
            <Typography type="body-xs" color="muted" className="px-2 pb-1">
              {group.label}
            </Typography>
            {group.items.map((item) =>
              item.children?.length ? (
                <NestedGroup key={item.key} item={item} active={active} />
              ) : (
                <NavLink key={item.key} item={item} active={active === item.key} />
              )
            )}
          </div>
        ))
      )}
    </div>
  );

  return (
    <nav aria-label="Settings sections" className="w-full lg:w-60">
      {nav}
    </nav>
  );
}

export function useSettingsNavKey(): SettingsNavKey {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return activeSettingsKey(pathname ?? '', searchParams.get('tab'), searchParams.get('view'));
}
