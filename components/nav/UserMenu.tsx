'use client';

import { useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { Dropdown, Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowRight01Icon,
  Database01Icon,
  HelpCircleIcon,
  Logout01Icon,
  Mail01Icon,
  Notification03Icon,
  PaintBoardIcon,
  Settings01Icon,
  TranslateIcon,
  Wallet01Icon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';
import { useLocale } from '@/context/LocaleContext';
import { isAppLocale, LOCALE_OPTIONS } from '@/lib/locale';
import UserAvatar from '@/components/ui/UserAvatar';
import { useInboxUnread } from '@/hooks/useInboxUnread';
import { logoutOnClient, useSession } from '@/hooks/useSession';
import { firstNameFromUser, fullNameFromUser, type NameSource } from '@/lib/userName';

export interface UserMenuProps {
  user: NameSource;
  onSettings: () => void;
  onLogout: () => void;
  accountHref?: string;
  variant?: 'header' | 'sidebar';
  compact?: boolean;
}

function MenuRow({
  icon,
  label,
  value,
  chevron = true,
}: {
  icon: IconSvgElement;
  label: string;
  value?: string;
  chevron?: boolean;
}) {
  return (
    <span className="flex w-full items-center gap-3">
      <HugeiconsIcon icon={icon} size={18} strokeWidth={1.5} className="shrink-0 text-foreground" />
      <span className="min-w-0 flex-1 truncate text-sm">{label}</span>
      {value ? (
        <span className="flex shrink-0 items-center gap-1 text-sm text-muted">
          <span className="max-w-28 truncate">{value}</span>
          {chevron ? <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={1.5} /> : null}
        </span>
      ) : null}
    </span>
  );
}

export default function UserMenu({
  user,
  onSettings,
  onLogout,
  accountHref = '/profile',
  variant = 'header',
  compact = false,
}: UserMenuProps) {
  const router = useRouter();
  const { t, locale, setLocale } = useLocale();
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false
  );
  const name = fullNameFromUser(user, 'Account');
  const email = user?.email?.trim() ?? '';
  const shortName = firstNameFromUser(user, name);
  const languageName = LOCALE_OPTIONS.find((item) => item.id === locale)?.name ?? 'English';
  const themeKey = theme === 'light' || theme === 'dark' || theme === 'system' ? theme : 'system';
  const sidebar = variant === 'sidebar';
  const isMember = accountHref === '/profile';
  const inboxUnread = useInboxUnread(isMember);

  return (
    <Dropdown>
      <Dropdown.Trigger
        aria-label={`${name} menu`}
        className={
          sidebar
            ? `flex h-auto items-center bg-transparent text-foreground shadow-none outline-none hover:bg-foreground/5 data-[hovered]:bg-foreground/5 data-[pressed]:bg-foreground/5 ${
                compact
                  ? 'size-9 justify-center rounded-lg p-0'
                  : 'w-full justify-start gap-2.5 rounded-lg px-2.5 py-2'
              }`
            : 'group inline-flex h-auto items-center gap-2 rounded-none bg-transparent p-0 text-foreground shadow-none outline-none hover:bg-transparent data-[hovered]:bg-transparent data-[pressed]:bg-transparent data-[focus-visible]:bg-transparent'
        }
      >
        <UserAvatar user={user} size="sm" />
        {sidebar && compact ? null : (
          <span
            className={
              sidebar
                ? 'min-w-0 flex-1 truncate text-left text-sm font-normal'
                : 'max-w-32 truncate text-sm font-normal underline-offset-[3px] group-hover:underline group-data-[pressed]:underline group-focus-visible:underline'
            }
          >
            {shortName}
          </span>
        )}
      </Dropdown.Trigger>
      <Dropdown.Popover placement={sidebar ? 'top start' : 'bottom end'} className="w-80">
        <div className="flex items-center gap-3 px-3 pt-3 pb-2">
          <UserAvatar user={user} size="md" />
          <div className="min-w-0">
            <Typography type="body-sm" className="truncate">
              {name}
            </Typography>
            {email ? (
              <Typography type="body-xs" color="muted" className="truncate">
                {email}
              </Typography>
            ) : null}
          </div>
        </div>
        <Dropdown.Menu
          aria-label="Account"
          onAction={(key) => {
            if (key === 'account') router.push(accountHref);
            if (key === 'inbox') router.push('/profile?tab=inbox');
            if (key === 'logout') onLogout();
            if (key === 'data') router.push('/settings?tab=data');
            if (key === 'notifications') router.push('/settings?tab=notifications');
            if (key === 'pricing') router.push('/packages');
            if (key === 'settings') onSettings();
            if (key === 'help') router.push('/settings?tab=help');
          }}
        >
          <Dropdown.Item id="account" textValue={t('settings.tab.profile')} className="text-brand">
            <span className="text-sm text-brand">{t('settings.tab.profile')}</span>
          </Dropdown.Item>
          {isMember ? (
            <Dropdown.Item id="inbox" textValue="Inbox">
              <MenuRow
                icon={Mail01Icon}
                label="Inbox"
                value={inboxUnread > 0 ? `${inboxUnread} new` : undefined}
                chevron={false}
              />
            </Dropdown.Item>
          ) : null}
          <Dropdown.Item id="logout" textValue={t('settings.help.logout')}>
            <MenuRow icon={Logout01Icon} label={t('settings.help.logout')} />
          </Dropdown.Item>
          <Dropdown.Section className="mt-1 border-t border-border pt-1">
            <Dropdown.Item id="data" textValue={t('settings.tab.data')}>
              <MenuRow icon={Database01Icon} label={t('settings.tab.data')} />
            </Dropdown.Item>
            <Dropdown.Item id="notifications" textValue={t('settings.tab.notifications')}>
              <MenuRow icon={Notification03Icon} label={t('settings.tab.notifications')} />
            </Dropdown.Item>
            <Dropdown.SubmenuTrigger>
              <Dropdown.Item id="appearance" textValue={t('settings.tab.appearance')}>
                <MenuRow
                  icon={PaintBoardIcon}
                  label={t('settings.tab.appearance')}
                  value={mounted ? t(`settings.theme.${themeKey}`) : undefined}
                  chevron={false}
                />
              </Dropdown.Item>
              <Dropdown.Popover placement="left top" className="w-48">
                <Dropdown.Menu aria-label={t('settings.tab.appearance')} onAction={(key) => setTheme(String(key))}>
                  <Dropdown.Item id="light" textValue={t('settings.theme.light')}>
                    {t('settings.theme.light')}
                  </Dropdown.Item>
                  <Dropdown.Item id="dark" textValue={t('settings.theme.dark')}>
                    {t('settings.theme.dark')}
                  </Dropdown.Item>
                  <Dropdown.Item id="system" textValue={t('settings.theme.system')}>
                    {t('settings.theme.system')}
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown.SubmenuTrigger>
            <Dropdown.SubmenuTrigger>
              <Dropdown.Item id="language" textValue={t('settings.appearance.language')}>
                <MenuRow
                  icon={TranslateIcon}
                  label={t('settings.appearance.language')}
                  value={languageName}
                  chevron={false}
                />
              </Dropdown.Item>
              <Dropdown.Popover placement="left top" className="w-48">
                <Dropdown.Menu
                  aria-label={t('settings.appearance.language')}
                  onAction={(key) => {
                    if (isAppLocale(key)) void setLocale(key);
                  }}
                >
                  {LOCALE_OPTIONS.map((option) => (
                    <Dropdown.Item key={option.id} id={option.id} textValue={option.name}>
                      {option.name}
                    </Dropdown.Item>
                  ))}
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown.SubmenuTrigger>
          </Dropdown.Section>
          <Dropdown.Section className="mt-1 border-t border-border pt-1">
            {sidebar ? null : (
              <Dropdown.Item id="pricing" textValue={t('nav.pricing')}>
                <MenuRow icon={Wallet01Icon} label={t('nav.pricing')} />
              </Dropdown.Item>
            )}
            <Dropdown.Item id="settings" textValue={t('settings.title')}>
              <MenuRow icon={Settings01Icon} label={t('settings.title')} />
            </Dropdown.Item>
            <Dropdown.Item id="help" textValue={t('settings.tab.help')}>
              <MenuRow icon={HelpCircleIcon} label={t('settings.tab.help')} />
            </Dropdown.Item>
          </Dropdown.Section>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

export function AccountMenu({
  variant = 'header',
  compact = false,
}: {
  variant?: 'header' | 'sidebar';
  compact?: boolean;
} = {}) {
  const router = useRouter();
  const { session, loading, invalidate } = useSession();

  const handleLogout = async () => {
    invalidate();
    try {
      await logoutOnClient();
    } catch (err) {
      console.error('[AccountMenu] Logout request failed:', err);
    } finally {
      invalidate();
      router.push('/');
      router.refresh();
    }
  };

  if (loading) {
    return <div className="size-8 animate-pulse rounded-lg bg-accent-lighter dark:bg-navy-light" />;
  }

  if (!session?.user) return null;

  return (
    <UserMenu
      user={session.user}
      accountHref="/settings/account"
      variant={variant}
      compact={compact}
      onSettings={() => router.push('/settings/account')}
      onLogout={handleLogout}
    />
  );
}
