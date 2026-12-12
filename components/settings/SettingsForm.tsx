'use client';

import { Suspense, useEffect, useState, type ReactNode } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Button,
  Input,
  Label,
  Switch,
  TextField,
  Typography,
} from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { HelpCircleIcon, Moon02Icon, SecurityLockIcon, Sun03Icon } from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';
import { useTheme } from 'next-themes';
import { useSession, clearSessionCache, logoutOnClient } from '@/hooks/useSession';
import { namePartsFromUser } from '@/lib/userName';
import { avatarStampFromUser } from '@/lib/userAvatar';
import { resizeAvatarFile } from '@/lib/resizeAvatar';
import UserAvatar from '@/components/ui/UserAvatar';
import {
  assessmentLayoutFromUser,
  homeCheckInFromUser,
  emailPrefsFromUser,
  notificationPrefsFromUser,
  practiceTimeFromUser,
  pronounsFromUser,
  type AssessmentLayout,
} from '@/lib/userSettings';
import { ONBOARDING_PRACTICE_TIMES, ONBOARDING_PRONOUNS } from '@/lib/onboarding';
import CrisisResources from '@/components/ui/CrisisResources';
import AskSupportForm from '@/components/user/AskSupportForm';
import FieldSelect from '@/components/ui/FieldSelect';
import SettingsNav, { isSettingsTab, useSettingsNavKey, type SettingsTab } from '@/components/settings/SettingsNav';
import { ChangePasswordModal, DeleteAccountModal } from '@/components/settings/SettingsAccountModals';
import SettingsDevices from '@/components/settings/SettingsDevices';
import SettingsBilling from '@/components/settings/SettingsBilling';
import { ChoosePhotoModal } from '@/components/settings/ChoosePhotoModal';
import { SettingsBodySkeleton } from '@/components/layout/PageSkeleton';
import { useLocale } from '@/context/LocaleContext';

function SettingsPageShell({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<SettingsBodySkeleton />}>
      <SettingsPageShellBody>{children}</SettingsPageShellBody>
    </Suspense>
  );
}

function SettingsPageShellBody({ children }: { children: ReactNode }) {
  const active = useSettingsNavKey();

  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      <div className="flex w-full flex-1 flex-col gap-8 px-6 py-8 lg:flex-row lg:items-start lg:gap-10 lg:px-8 lg:py-10">
        <div className="shrink-0 lg:sticky lg:top-[calc(var(--app-navbar-height)+1.5rem)] lg:self-start">
          <SettingsNav active={active} />
        </div>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}

function SettingsPageHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <header className="flex flex-col gap-1 pb-2">
      <Typography type="h3">{title}</Typography>
      <Typography type="body-sm" color="muted">
        {subtitle}
      </Typography>
    </header>
  );
}

function SettingsSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-4 border-t border-border pt-8 xl:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] xl:gap-10">
      <div className="flex flex-col gap-1">
        <Typography type="body" className="font-medium">
          {title}
        </Typography>
        {description ? (
          <Typography type="body-sm" color="muted">
            {description}
          </Typography>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-col rounded-2xl bg-default/25 px-4">{children}</div>
    </section>
  );
}

function SettingRow({
  label,
  description,
  badge,
  children,
}: {
  label: string;
  description?: string;
  badge?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 border-t border-border py-4 first:border-t-0 sm:flex-row sm:items-center sm:justify-between sm:gap-10">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Typography type="body-sm" className="font-medium">
            {label}
          </Typography>
          {badge ? (
            <span className="rounded-full bg-brand/15 px-2 py-0.5 text-[11px] leading-4 text-brand">
              {badge}
            </span>
          ) : null}
        </div>
        {description ? (
          <Typography type="body-sm" color="muted" className="mt-0.5">
            {description}
          </Typography>
        ) : null}
      </div>
      {children ? <div className="shrink-0 sm:flex sm:w-56 sm:justify-end">{children}</div> : null}
    </div>
  );
}

function PlaceholderSwitch({ label }: { label: string }) {
  return (
    <Switch aria-label={label} isSelected={false} isDisabled>
      <Switch.Content>
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
      </Switch.Content>
    </Switch>
  );
}

function ThemePreview({ dark }: { dark: boolean }) {
  return (
    <div
      className={`overflow-hidden rounded-lg border ${
        dark ? 'border-white/10 bg-[#1c1f1d] text-white' : 'border-black/10 bg-[#f4f6f5] text-neutral-800'
      }`}
    >
      <div className={`flex h-7 items-center gap-1.5 px-2 ${dark ? 'bg-[#141716]' : 'bg-white'}`}>
        <span className={`h-1.5 w-8 rounded-full ${dark ? 'bg-white/20' : 'bg-black/10'}`} />
        <span className={`h-1.5 w-6 rounded-full ${dark ? 'bg-white/15' : 'bg-black/8'}`} />
        <span className={`h-1.5 w-10 rounded-full ${dark ? 'bg-white/15' : 'bg-black/8'}`} />
      </div>
      <div className="flex gap-2 p-3">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <span className={`h-1.5 w-16 rounded-full ${dark ? 'bg-white/15' : 'bg-black/10'}`} />
          <span className="h-2 w-full rounded-full bg-brand/70" />
          <span className={`h-8 rounded-md ${dark ? 'bg-white/8' : 'bg-white'}`} />
        </div>
        <span className={`h-10 w-8 shrink-0 rounded-md ${dark ? 'bg-white/10' : 'bg-white'}`} />
      </div>
    </div>
  );
}

function ThemeCard({
  icon,
  title,
  description,
  caption,
  dark,
  active,
  activeLabel,
  onSelect,
}: {
  icon: IconSvgElement;
  title: string;
  description: string;
  caption: string;
  dark: boolean;
  active: boolean;
  activeLabel: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex flex-col gap-3 rounded-xl border p-4 text-left transition-colors ${
        active ? 'border-brand bg-brand/10' : 'border-border hover:bg-default/30'
      }`}
    >
      <div className="flex items-center gap-2">
        <HugeiconsIcon icon={icon} size={16} strokeWidth={1.5} />
        <span className="min-w-0 flex-1 text-sm">{title}</span>
        {active ? (
          <span className="rounded-full bg-brand/15 px-2 py-0.5 text-[11px] leading-4 text-brand">{activeLabel}</span>
        ) : null}
      </div>
      <p className="text-xs leading-5 text-muted">{description}</p>
      <ThemePreview dark={dark} />
      <span className="text-xs text-muted">{caption}</span>
    </button>
  );
}

async function patchSettings(payload: Record<string, unknown>) {
  const response = await fetch('/api/settings', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Could not save settings.');
  }
  clearSessionCache();
}

function SettingsFormBody() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab: SettingsTab = isSettingsTab(tabParam) ? tabParam : 'profile';

  const { session, loading: sessionLoading, invalidate } = useSession();
  const { t } = useLocale();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [pronouns, setPronouns] = useState('');
  const [practiceTime, setPracticeTime] = useState('');
  const [homeCheckIn, setHomeCheckIn] = useState(true);
  const [notifyInApp, setNotifyInApp] = useState(true);
  const [notifyWelcome, setNotifyWelcome] = useState(true);
  const [notifyActivity, setNotifyActivity] = useState(true);
  const [notifyNextStep, setNotifyNextStep] = useState(true);
  const [notifyStreak, setNotifyStreak] = useState(true);
  const [emailPrefs, setEmailPrefs] = useState({ receipts: true, replies: true, certificates: true, reminders: true });
  const [notifySaving, setNotifySaving] = useState(false);
  const [notifyError, setNotifyError] = useState('');
  const [saving, setSaving] = useState(false);
  const [homeSaving, setHomeSaving] = useState(false);
  const [error, setError] = useState('');
  const [homeError, setHomeError] = useState('');
  const [saved, setSaved] = useState(false);

  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  const [loggingOut, setLoggingOut] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [assessmentLayout, setAssessmentLayout] = useState<AssessmentLayout>('step');
  const [layoutSaving, setLayoutSaving] = useState(false);
  const [layoutError, setLayoutError] = useState('');
  const [photoSaving, setPhotoSaving] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [photoSaved, setPhotoSaved] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoOpen, setPhotoOpen] = useState(false);

  const themeOptions = [
    { id: 'light', name: t('settings.theme.light') },
    { id: 'dark', name: t('settings.theme.dark') },
    { id: 'system', name: t('settings.theme.system') },
  ];

  const helpLinks = [
    { name: t('settings.help.privacy'), href: '/privacy' },
    { name: t('settings.help.terms'), href: '/terms' },
    { name: t('settings.help.contact'), href: '/contact' },
  ];

  useEffect(() => {
    if (tabParam === 'security' || searchParams.get('password') === '1') {
      setPasswordOpen(true);
      router.replace('/settings?tab=profile', { scroll: false });
    }
  }, [router, searchParams, tabParam]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!session) return;
    const names = namePartsFromUser(session.user);
    setFirstName(names.firstName);
    setLastName(names.lastName);
    setPronouns(pronounsFromUser(session.user));
    setPracticeTime(practiceTimeFromUser(session.user));
    setAssessmentLayout(assessmentLayoutFromUser(session.user));
    setHomeCheckIn(homeCheckInFromUser(session.user));
    const notifications = notificationPrefsFromUser(session.user);
    setNotifyInApp(notifications.inApp);
    setNotifyWelcome(notifications.welcome);
    setNotifyActivity(notifications.activity);
    setNotifyNextStep(notifications.nextStep);
    setNotifyStreak(notifications.streak);
    setEmailPrefs(emailPrefsFromUser(session.user));
  }, [session]);

  const email = session?.user.email ?? '';
  const hasPhoto = Boolean(photoPreview || avatarStampFromUser(session?.user));

  const handlePhotoPick = async (file: File | undefined) => {
    if (!file) return;
    setPhotoSaving(true);
    setPhotoError('');
    setPhotoSaved(false);
    let previewUrl: string | null = null;
    try {
      const blob = await resizeAvatarFile(file);
      previewUrl = URL.createObjectURL(blob);
      setPhotoPreview(previewUrl);
      const body = new FormData();
      body.append('file', blob, 'avatar.jpg');
      const response = await fetch('/api/settings/avatar', { method: 'POST', body });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(typeof data.error === 'string' ? data.error : 'Could not save that photo.');
      }
      setPhotoSaved(true);
      clearSessionCache();
      setPhotoOpen(false);
    } catch (err) {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPhotoPreview(null);
      setPhotoError(err instanceof Error ? err.message : 'Could not save that photo.');
    } finally {
      setPhotoSaving(false);
    }
  };

  const handlePhotoRemove = async () => {
    setPhotoSaving(true);
    setPhotoError('');
    setPhotoSaved(false);
    try {
      const response = await fetch('/api/settings/avatar', { method: 'DELETE' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(typeof data.error === 'string' ? data.error : 'Could not remove that photo.');
      }
      if (photoPreview) URL.revokeObjectURL(photoPreview);
      setPhotoPreview(null);
      setPhotoSaved(true);
      clearSessionCache();
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Could not remove that photo.');
    } finally {
      setPhotoSaving(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      await patchSettings({ firstName, lastName, pronouns: pronouns || null });
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleHomeCheckIn = async (selected: boolean) => {
    const previous = homeCheckIn;
    setHomeCheckIn(selected);
    setHomeSaving(true);
    setHomeError('');
    try {
      await patchSettings({ homeCheckIn: selected });
    } catch (err) {
      setHomeCheckIn(previous);
      setHomeError(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setHomeSaving(false);
    }
  };

  const saveNotification = async (
    key:
      | 'notifyInApp'
      | 'notifyWelcome'
      | 'notifyActivity'
      | 'notifyNextStep'
      | 'notifyStreak'
      | 'emailReceipts'
      | 'emailReplies'
      | 'emailCertificates'
      | 'emailReminders',
    selected: boolean,
    revert: () => void,
  ) => {
    setNotifySaving(true);
    setNotifyError('');
    try {
      await patchSettings({ [key]: selected });
    } catch (err) {
      revert();
      setNotifyError(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setNotifySaving(false);
    }
  };

  const handlePracticeTime = async (value: string) => {
    const previous = practiceTime;
    setPracticeTime(value);
    setHomeSaving(true);
    setHomeError('');
    try {
      await patchSettings({ practiceTime: value || null });
    } catch (err) {
      setPracticeTime(previous);
      setHomeError(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setHomeSaving(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    setExportError('');
    try {
      const response = await fetch('/api/settings/export');
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setExportError(typeof data.error === 'string' ? data.error : 'Could not download your data.');
        return;
      }
      const blob = await response.blob();
      const disposition = response.headers.get('Content-Disposition') ?? '';
      const match = disposition.match(/filename="([^"]+)"/);
      const filename = match?.[1] ?? 'qhrt-data.json';
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setExportError('Network error. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    invalidate();
    try {
      await logoutOnClient();
    } catch {
      // Still leave the session locally.
    } finally {
      invalidate();
      router.push('/');
      router.refresh();
      setLoggingOut(false);
    }
  };

  if (sessionLoading) {
    return <SettingsBodySkeleton />;
  }

  return (
    <SettingsPageShell>
      {activeTab === 'profile' ? (
        <div className="flex flex-col gap-8">
          <SettingsPageHeader
            title="Account"
            subtitle="Your profile, sign-in, and devices."
          />
          <SettingsSection title="Profile" description="Your name and photo, as shown around the app.">
            <div className="flex flex-col gap-4 py-4">
              <div className="flex items-start gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setPhotoError('');
                    setPhotoOpen(true);
                  }}
                  className="shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                  aria-label={t('settings.profile.changePhoto')}
                >
                  <UserAvatar user={session?.user} size="md" src={photoPreview ?? undefined} />
                </button>
                <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
                  <TextField name="firstName" fullWidth>
                    <Label htmlFor="settings-first-name">First name</Label>
                    <Input
                      id="settings-first-name"
                      fullWidth
                      placeholder="First name"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                    />
                  </TextField>
                  <TextField name="lastName" fullWidth>
                    <Label htmlFor="settings-last-name">Last name</Label>
                    <Input
                      id="settings-last-name"
                      fullWidth
                      placeholder="Last name"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                    />
                  </TextField>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <button
                  type="button"
                  disabled={photoSaving}
                  onClick={() => {
                    setPhotoError('');
                    setPhotoOpen(true);
                  }}
                  className="text-brand hover:opacity-80 disabled:opacity-50"
                >
                  {t('settings.profile.changePhoto')}
                </button>
                {hasPhoto ? (
                  <button
                    type="button"
                    disabled={photoSaving}
                    onClick={() => void handlePhotoRemove()}
                    className="text-muted hover:text-foreground disabled:opacity-50"
                  >
                    {t('settings.profile.removePhoto')}
                  </button>
                ) : null}
              </div>
            </div>
            <SettingRow label="Pronouns" description="Only you see this.">
              <FieldSelect
                placeholder="Select pronouns"
                selectedKey={pronouns}
                onChange={setPronouns}
                items={ONBOARDING_PRONOUNS.map((item) => ({ id: item.id, name: item.label }))}
              />
            </SettingRow>
            {photoError ? (
              <Typography type="body-sm" className="py-2 text-danger">
                {photoError}
              </Typography>
            ) : null}
            {photoSaved && !photoError ? (
              <Typography type="body-sm" color="muted" className="py-2">
                {t('settings.profile.photoSaved')}
              </Typography>
            ) : null}
            {error ? (
              <Typography type="body-sm" className="py-2 text-danger">
                {error}
              </Typography>
            ) : null}
            {saved && !error ? (
              <Typography type="body-sm" color="muted" className="py-2">
                Profile saved.
              </Typography>
            ) : null}
            <div className="flex justify-end py-3">
              <Button
                size="sm"
                variant="primary"
                isPending={saving}
                isDisabled={saving}
                onPress={() => void handleSave()}
              >
                Save
              </Button>
            </div>

            <div className="mb-4 flex flex-col items-start gap-3 rounded-xl bg-brand/10 px-4 py-4">
              <div className="flex items-start gap-3">
                <HugeiconsIcon
                  icon={SecurityLockIcon}
                  size={18}
                  strokeWidth={1.5}
                  className="mt-0.5 shrink-0 text-brand"
                />
                <Typography type="body-sm">{t('settings.security.passkeyBanner')}</Typography>
              </div>
              <Button size="sm" variant="primary" isDisabled>
                {t('settings.security.addPasskey')}
              </Button>
            </div>
          </SettingsSection>
          <SettingsSection title={t('settings.security.title')} description="How you sign in, and how that sign-in is protected.">
            <SettingRow label={t('settings.security.email')} description={email || 'No email on this account'} />
            <SettingRow
              label={t('settings.security.passkeys')}
              badge={t('settings.security.recommended')}
              description={t('settings.security.passkeysHint')}
            >
              <Button size="sm" variant="outline" isDisabled>
                {t('settings.security.addPasskey')}
              </Button>
            </SettingRow>
            <SettingRow label={t('settings.security.twoFactor')} description={t('settings.security.twoFactorHint')}>
              <Button size="sm" variant="outline" isDisabled>
                {t('settings.security.addTwoFactor')}
              </Button>
            </SettingRow>
            <SettingRow label={t('settings.security.password')} description={t('settings.security.passwordHint')}>
              <Button size="sm" variant="outline" onPress={() => setPasswordOpen(true)}>
                {t('settings.security.changePassword')}
              </Button>
            </SettingRow>
          </SettingsSection>
          {session?.user.id ? <SettingsDevices userId={session.user.id} /> : null}
          <SettingsSection title="Danger zone" description="Permanent changes to your account.">
            <SettingRow
              label="Delete my account"
              description="Removes your account and the data stored with it."
            >
              <Button size="sm" variant="danger" onPress={() => setDeleteOpen(true)}>
                Delete my account
              </Button>
            </SettingRow>
          </SettingsSection>

          <ChoosePhotoModal
            isOpen={photoOpen}
            onClose={() => setPhotoOpen(false)}
            saving={photoSaving}
            error={photoError}
            onFile={(file) => void handlePhotoPick(file)}
          />
          <ChangePasswordModal isOpen={passwordOpen} onClose={() => setPasswordOpen(false)} />

          <DeleteAccountModal isOpen={deleteOpen} onClose={() => setDeleteOpen(false)} email={email} />
        </div>
      ) : null}

      {activeTab === 'notifications' ? (
        <div className="flex flex-col gap-8">
          <SettingsPageHeader
            title={t('settings.notifications.title')}
            subtitle={t('settings.notifications.subtitle')}
          />
          <SettingsSection title={t('settings.notifications.inApp')} description="What the bell in the top bar shows.">

            <SettingRow
              label={t('settings.notifications.bell')}
              description={t('settings.notifications.bellHint')}
            >
              <Switch
                aria-label={t('settings.notifications.bell')}
                isSelected={notifyInApp}
                isDisabled={notifySaving}
                onChange={(selected) => {
                  const previous = notifyInApp;
                  setNotifyInApp(selected);
                  void saveNotification('notifyInApp', selected, () => setNotifyInApp(previous));
                }}
              >
                <Switch.Content>
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                </Switch.Content>
              </Switch>
            </SettingRow>
            <SettingRow
              label={t('settings.notifications.welcome')}
              description={t('settings.notifications.welcomeHint')}
            >
              <Switch
                aria-label={t('settings.notifications.welcome')}
                isSelected={notifyWelcome}
                isDisabled={notifySaving || !notifyInApp}
                onChange={(selected) => {
                  const previous = notifyWelcome;
                  setNotifyWelcome(selected);
                  void saveNotification('notifyWelcome', selected, () => setNotifyWelcome(previous));
                }}
              >
                <Switch.Content>
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                </Switch.Content>
              </Switch>
            </SettingRow>
            <SettingRow
              label={t('settings.notifications.finished')}
              description={t('settings.notifications.finishedHint')}
            >
              <Switch
                aria-label={t('settings.notifications.finished')}
                isSelected={notifyActivity}
                isDisabled={notifySaving || !notifyInApp}
                onChange={(selected) => {
                  const previous = notifyActivity;
                  setNotifyActivity(selected);
                  void saveNotification('notifyActivity', selected, () => setNotifyActivity(previous));
                }}
              >
                <Switch.Content>
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                </Switch.Content>
              </Switch>
            </SettingRow>
            <SettingRow
              label={t('settings.notifications.nextStep')}
              description={t('settings.notifications.nextStepHint')}
            >
              <Switch
                aria-label={t('settings.notifications.nextStep')}
                isSelected={notifyNextStep}
                isDisabled={notifySaving || !notifyInApp}
                onChange={(selected) => {
                  const previous = notifyNextStep;
                  setNotifyNextStep(selected);
                  void saveNotification('notifyNextStep', selected, () => setNotifyNextStep(previous));
                }}
              >
                <Switch.Content>
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                </Switch.Content>
              </Switch>
            </SettingRow>
            <SettingRow
              label={t('settings.notifications.streak')}
              description={t('settings.notifications.streakHint')}
            >
              <Switch
                aria-label={t('settings.notifications.streak')}
                isSelected={notifyStreak}
                isDisabled={notifySaving || !notifyInApp}
                onChange={(selected) => {
                  const previous = notifyStreak;
                  setNotifyStreak(selected);
                  void saveNotification('notifyStreak', selected, () => setNotifyStreak(previous));
                }}
              >
                <Switch.Content>
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                </Switch.Content>
              </Switch>
            </SettingRow>
            {notifyError ? (
              <Typography type="body-sm" className="py-2 text-danger">
                {notifyError}
              </Typography>
            ) : null}
          </SettingsSection>
          <SettingsSection title={t('settings.notifications.device')} description="Only affects this browser.">

            <SettingRow
              label={t('settings.notifications.push')}
              description={t('settings.notifications.pushHint')}
            >
              <PlaceholderSwitch label={t('settings.notifications.push')} />
            </SettingRow>
            <SettingRow
              label={t('settings.notifications.sound')}
              description={t('settings.notifications.soundHint')}
            >
              <PlaceholderSwitch label={t('settings.notifications.sound')} />
            </SettingRow>
            <SettingRow
              label={t('settings.notifications.quiet')}
              description={t('settings.notifications.quietHint')}
            >
              <PlaceholderSwitch label={t('settings.notifications.quiet')} />
            </SettingRow>
          </SettingsSection>
          <SettingsSection title={t('settings.notifications.email')} description="What can land in your inbox.">

            {(
              [
                { key: 'replies', field: 'emailReplies', label: 'replies' },
                { key: 'certificates', field: 'emailCertificates', label: 'certificates' },
                { key: 'reminders', field: 'emailReminders', label: 'reminders' },
                { key: 'receipts', field: 'emailReceipts', label: 'billing' },
              ] as const
            ).map((item) => (
              <SettingRow
                key={item.key}
                label={t(`settings.notifications.${item.label}`)}
                description={t(`settings.notifications.${item.label}Hint`)}
              >
                <Switch
                  aria-label={t(`settings.notifications.${item.label}`)}
                  isSelected={emailPrefs[item.key]}
                  isDisabled={notifySaving}
                  onChange={(selected) => {
                    const previous = emailPrefs[item.key];
                    setEmailPrefs((current) => ({ ...current, [item.key]: selected }));
                    void saveNotification(item.field, selected, () =>
                      setEmailPrefs((current) => ({ ...current, [item.key]: previous }))
                    );
                  }}
                >
                  <Switch.Content>
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                  </Switch.Content>
                </Switch>
              </SettingRow>
            ))}
            <SettingRow
              label={t('settings.notifications.journal')}
              description={t('settings.notifications.journalHint')}
            >
              <PlaceholderSwitch label={t('settings.notifications.journal')} />
            </SettingRow>
            <SettingRow
              label={t('settings.notifications.digest')}
              description={t('settings.notifications.digestHint')}
            >
              <PlaceholderSwitch label={t('settings.notifications.digest')} />
            </SettingRow>
            <SettingRow
              label={t('settings.notifications.modules')}
              description={t('settings.notifications.modulesHint')}
            >
              <PlaceholderSwitch label={t('settings.notifications.modules')} />
            </SettingRow>
            <SettingRow
              label={t('settings.notifications.announcements')}
              description={t('settings.notifications.announcementsHint')}
            >
              <PlaceholderSwitch label={t('settings.notifications.announcements')} />
            </SettingRow>
            <Link
              href="/settings?tab=help"
              className="mt-2 flex w-fit items-center gap-2 py-2 text-sm text-muted hover:text-foreground"
            >
              <HugeiconsIcon icon={HelpCircleIcon} size={16} strokeWidth={1.5} />
              {t('settings.notifications.learn')}
            </Link>
          </SettingsSection>
        </div>
      ) : null}

      {activeTab === 'home' ? (
        <div className="flex flex-col gap-8">
          <SettingsPageHeader
            title={t('settings.home.title')}
            subtitle="The check-in on Home, and when you usually practice."
          />
          <SettingsSection title={t('settings.home.title')} description="What Home asks you, and when it suggests things.">

            <SettingRow
              label={t('settings.home.checkIn')}
              description={t('settings.home.checkInDescription')}
            >
              <Switch
                aria-label={t('settings.home.checkIn')}
                isSelected={homeCheckIn}
                isDisabled={homeSaving}
                onChange={(selected) => void handleHomeCheckIn(selected)}
              >
                <Switch.Content>
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                </Switch.Content>
              </Switch>
            </SettingRow>
            <SettingRow
              label={t('settings.home.practiceTime')}
              description="Home uses this when it suggests a next step."
            >
              <FieldSelect
                placeholder={t('settings.home.practicePlaceholder')}
                selectedKey={practiceTime}
                onChange={(value) => void handlePracticeTime(value)}
                isDisabled={homeSaving}
                items={ONBOARDING_PRACTICE_TIMES.map((item) => ({
                  id: item.id,
                  name: item.label,
                }))}
              />
            </SettingRow>
            {homeError ? (
              <Typography type="body-sm" className="py-2 text-danger">
                {homeError}
              </Typography>
            ) : null}
          </SettingsSection>
        </div>
      ) : null}

      {activeTab === 'appearance' ? (
        <div className="flex flex-col gap-8">
          <SettingsPageHeader
            title={t('settings.appearance.title')}
            subtitle="How the app looks, and which language the menus use."
          />
          {mounted ? (
            <>
              <SettingsSection title={t('settings.appearance.themeMode')} description="Light, dark, or match this device.">

                <SettingRow
                  label={t('settings.appearance.themeMode')}
                  description={t('settings.appearance.themeModeHint')}
                >
                  <FieldSelect
                    placeholder={t('settings.appearance.themePlaceholder')}
                    selectedKey={theme ?? 'system'}
                    onChange={setTheme}
                    items={themeOptions}
                  />
                </SettingRow>
                <div className="grid grid-cols-1 gap-3 py-3 sm:grid-cols-2">
                  <ThemeCard
                    icon={Sun03Icon}
                    title={t('settings.appearance.lightTheme')}
                    description={t('settings.appearance.lightHint')}
                    caption={t('settings.appearance.lightDefault')}
                    dark={false}
                    active={(theme === 'system' ? resolvedTheme : theme) === 'light'}
                    activeLabel={t('settings.appearance.active')}
                    onSelect={() => setTheme('light')}
                  />
                  <ThemeCard
                    icon={Moon02Icon}
                    title={t('settings.appearance.darkTheme')}
                    description={t('settings.appearance.darkHint')}
                    caption={t('settings.appearance.darkDefault')}
                    dark
                    active={(theme === 'system' ? resolvedTheme : theme) === 'dark'}
                    activeLabel={t('settings.appearance.active')}
                    onSelect={() => setTheme('dark')}
                  />
                </div>
              </SettingsSection>
              <SettingsSection title={t('settings.appearance.contrast')} description="Stronger edges and text. Coming soon.">

                <SettingRow
                  label={t('settings.appearance.increaseContrast')}
                  description={t('settings.appearance.increaseContrastHint')}
                >
                  <PlaceholderSwitch label={t('settings.appearance.increaseContrast')} />
                </SettingRow>
                <SettingRow label={t('settings.appearance.contrastLight')}>
                  <PlaceholderSwitch label={t('settings.appearance.contrastLight')} />
                </SettingRow>
                <SettingRow label={t('settings.appearance.contrastDark')}>
                  <PlaceholderSwitch label={t('settings.appearance.contrastDark')} />
                </SettingRow>
              </SettingsSection>
              <SettingsSection title={t('settings.appearance.moduleLayout')} description="How questions appear inside a chapter.">

                <SettingRow
                  label={t('settings.appearance.moduleLayout')}
                  description={t('settings.appearance.moduleLayoutDescription')}
                >
                  <FieldSelect
                    placeholder={t('settings.appearance.moduleLayout')}
                    selectedKey={assessmentLayout}
                    isDisabled={layoutSaving}
                    onChange={(value) => {
                      const previous = assessmentLayout;
                      const next = value === 'form' ? 'form' : 'step';
                      setAssessmentLayout(next);
                      setLayoutError('');
                      setLayoutSaving(true);
                      void patchSettings({ assessmentLayout: next })
                        .catch((err) => {
                          setAssessmentLayout(previous);
                          setLayoutError(err instanceof Error ? err.message : 'Could not save settings.');
                        })
                        .finally(() => setLayoutSaving(false));
                    }}
                    items={[
                      { id: 'step', name: t('settings.appearance.moduleLayoutStep') },
                      { id: 'form', name: t('settings.appearance.moduleLayoutForm') },
                    ]}
                  />
                </SettingRow>
                {layoutError ? (
                  <Typography type="body-sm" className="py-2 text-danger">
                    {layoutError}
                  </Typography>
                ) : null}
              </SettingsSection>
            </>
          ) : (
            <div className="h-16" aria-hidden />
          )}
        </div>
      ) : null}

      {activeTab === 'billing' ? <SettingsBilling /> : null}

      {activeTab === 'data' ? (
        <div className="flex flex-col gap-8">
          <SettingsPageHeader
            title={t('settings.data.title')}
            subtitle="A file of what is stored for your account."
          />
          <SettingsSection title={t('settings.data.title')} description="Take a copy of everything stored for you.">

            {exportError ? (
              <Typography type="body-sm" className="py-2 text-danger">
                {exportError}
              </Typography>
            ) : null}
            <SettingRow label={t('settings.data.download')} description="Journal, check-ins, and account details.">
              <Button
                size="sm"
                variant="outline"
                isPending={exporting}
                isDisabled={exporting}
                onPress={() => void handleExport()}
              >
                {t('settings.data.download')}
              </Button>
            </SettingRow>
          </SettingsSection>
        </div>
      ) : null}

      {activeTab === 'help' ? (
        <div className="flex flex-col gap-8">
          <SettingsPageHeader title={t('settings.help.title')} subtitle="Ask a person, get urgent support, or sign out." />
          <section className="flex flex-col gap-3">
            <AskSupportForm />
          </section>
          <section className="flex flex-col gap-3">
            <Typography type="h5">Urgent help</Typography>
            <CrisisResources variant="full" />
          </section>
          <SettingsSection title="More" description="Policies, contact details, and signing out.">

            {helpLinks.map((item) => (
              <SettingRow key={item.href} label={item.name}>
                <Link href={item.href} className="text-sm text-foreground underline-offset-2 hover:underline">
                  Open
                </Link>
              </SettingRow>
            ))}
            <SettingRow label={t('settings.help.logout')} description="Ends this session on this device.">
              <Button
                size="sm"
                variant="outline"
                isPending={loggingOut}
                isDisabled={loggingOut}
                onPress={() => void handleLogout()}
              >
                {t('settings.help.logout')}
              </Button>
            </SettingRow>
          </SettingsSection>
        </div>
      ) : null}
    </SettingsPageShell>
  );
}

export default function SettingsForm() {
  return <SettingsFormBody />;
}
