'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { notFound, usePathname, useRouter } from 'next/navigation';
import { Button, Input, Label, TextField, Typography } from '@heroui/react';
import { useTheme } from 'next-themes';
import { AdminNotice } from '@/components/admin/AdminNotice';
import { AdminSettingsSkeleton } from '@/components/admin/AdminLoaders';
import { AdminPage } from '@/components/admin/AdminShell';
import { ChangePasswordModal, DeleteAccountModal } from '@/components/settings/SettingsAccountModals';
import SettingsDevices from '@/components/settings/SettingsDevices';
import { ChoosePhotoModal } from '@/components/settings/ChoosePhotoModal';
import FieldSelect from '@/components/ui/FieldSelect';
import UserAvatar from '@/components/ui/UserAvatar';
import { clearSessionCache, logoutOnClient, useSession } from '@/hooks/useSession';
import { resizeAvatarFile } from '@/lib/resizeAvatar';
import { avatarStampFromUser } from '@/lib/userAvatar';
import { fullNameFromUser, namePartsFromUser } from '@/lib/userName';
import { ADMIN_ACCOUNT_SECTIONS, adminAccountSection } from '@/lib/adminAccountPaths';

async function patchSettings(payload: Record<string, unknown>) {
  const response = await fetch('/api/settings', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Could not save your account.');
  }
  clearSessionCache();
}

function AccountRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] sm:items-center sm:gap-8">
      <div className="min-w-0">
        <Typography type="body-sm">{label}</Typography>
        {description ? (
          <Typography type="body-xs" color="muted" className="mt-0.5">
            {description}
          </Typography>
        ) : null}
      </div>
      {children ? <div className="min-w-0 w-full">{children}</div> : null}
    </div>
  );
}

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title?: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      role="tabpanel"
      aria-labelledby={`account-tab-${id}`}
      className="grid gap-4 border-t border-border pt-8 xl:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] xl:gap-10"
    >
      <div className="flex flex-col gap-1">
        {title ? (
          <Typography type="body" className="font-medium">
            {title}
          </Typography>
        ) : null}
        {description ? (
          <Typography type="body-sm" color="muted">
            {description}
          </Typography>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-col divide-y divide-border rounded-2xl bg-default/25 px-4">{children}</div>
    </section>
  );
}

export default function AdminAccountPage() {
  const router = useRouter();
  const { session, loading } = useSession();
  const { theme, setTheme } = useTheme();
  const pathname = usePathname();
  const section = adminAccountSection(pathname);
  const [mounted, setMounted] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [photoSaving, setPhotoSaving] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!session) return;
    const names = namePartsFromUser(session.user);
    setFirstName(names.firstName);
    setLastName(names.lastName);
  }, [session]);

  const email = session?.user.email ?? '';
  const displayName = fullNameFromUser(session?.user, email || 'Account');
  const hasPhoto = Boolean(photoPreview || avatarStampFromUser(session?.user));
  const themeKey = theme === 'light' || theme === 'dark' || theme === 'system' ? theme : 'system';

  const savePhotoFile = async (file: File) => {
    setPhotoSaving(true);
    setPhotoError('');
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

  const handlePhotoPick = async (file: File | undefined) => {
    if (!file) return;
    await savePhotoFile(file);
  };

  const handlePhotoRemove = async () => {
    setPhotoSaving(true);
    setPhotoError('');
    try {
      const response = await fetch('/api/settings/avatar', { method: 'DELETE' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(typeof data.error === 'string' ? data.error : 'Could not remove that photo.');
      }
      if (photoPreview) URL.revokeObjectURL(photoPreview);
      setPhotoPreview(null);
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
      await patchSettings({ firstName, lastName });
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your account.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    clearSessionCache();
    try {
      await logoutOnClient();
    } catch {
      // Still leave the session locally.
    } finally {
      router.push('/');
      router.refresh();
      setLoggingOut(false);
    }
  };

  if (pathname?.startsWith('/settings/') && !section) {
    notFound();
  }

  if (loading) {
    return (
      <AdminPage>
        <AdminSettingsSkeleton />
      </AdminPage>
    );
  }

  return (
    <AdminPage>
      {section === 'sessions' ? (
        <AdminNotice
          id="account-security"
          title="Password and sign-in live under Security"
          detail="Change the password for this admin account from there."
          actionLabel="Open security"
          href="/settings/security"
        />
      ) : (
        <AdminNotice
          id="account-sessions"
          title="See every device on this account"
          detail="Sessions lists where you are signed in, and lets you sign a device out."
          actionLabel="Review sessions"
          href="/settings/sessions"
        />
      )}
      <div className="grid w-full grid-cols-1 gap-8 lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-12">
        <nav aria-label="Account sections" className="lg:sticky lg:top-6 lg:self-start">
          <div role="tablist" className="flex gap-1 overflow-x-auto lg:flex-col">
            {ADMIN_ACCOUNT_SECTIONS.map((item) => {
              const active = section === item.id;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  role="tab"
                  id={`account-tab-${item.id}`}
                  aria-selected={active}
                  aria-controls={`account-panel-${item.id}`}
                  className={`shrink-0 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors ${
                    active
                      ? 'bg-foreground/8 text-foreground'
                      : 'text-muted hover:bg-foreground/5 hover:text-foreground'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>

        <div className="flex min-w-0 flex-col gap-12">
          <header className="flex items-center gap-4">
            <UserAvatar
              user={session?.user}
              size="md"
              src={photoPreview ?? undefined}
              className="size-16"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Typography type="h3" className="truncate">
                  {displayName}
                </Typography>
                <span className="rounded-full bg-foreground/5 px-2 py-0.5 text-[11px] leading-4 text-muted">
                  Admin
                </span>
              </div>
              <Typography type="body-sm" color="muted" className="truncate">
                {email || 'No email on this account'}
              </Typography>
            </div>
          </header>

          {section === 'account' ? (
          <Section id="account" title="Profile" description="Your name and photo on this admin account.">
            <AccountRow label="Photo" description="Shown on this admin account.">
              <div className="flex flex-wrap items-center gap-3 text-sm sm:justify-end">
                <button
                  type="button"
                  disabled={photoSaving}
                  onClick={() => {
                    setPhotoError('');
                    setPhotoOpen(true);
                  }}
                  className="shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:opacity-50"
                  aria-label="Change photo"
                >
                  <UserAvatar user={session?.user} size="md" src={photoPreview ?? undefined} />
                </button>
                <button
                  type="button"
                  disabled={photoSaving}
                  onClick={() => {
                    setPhotoError('');
                    setPhotoOpen(true);
                  }}
                  className="text-brand hover:opacity-80 disabled:opacity-50"
                >
                  {photoSaving ? 'Saving…' : 'Change photo'}
                </button>
                {hasPhoto ? (
                  <button
                    type="button"
                    disabled={photoSaving}
                    onClick={() => void handlePhotoRemove()}
                    className="text-muted hover:text-foreground disabled:opacity-50"
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            </AccountRow>
            <AccountRow label="First name">
              <TextField name="firstName" fullWidth>
                <Label htmlFor="admin-first-name" className="sr-only">
                  First name
                </Label>
                <Input
                  id="admin-first-name"
                  fullWidth
                  placeholder="First name"
                  value={firstName}
                  onChange={(event) => setFirstName(event.target.value)}
                />
              </TextField>
            </AccountRow>
            <AccountRow label="Last name">
              <TextField name="lastName" fullWidth>
                <Label htmlFor="admin-last-name" className="sr-only">
                  Last name
                </Label>
                <Input
                  id="admin-last-name"
                  fullWidth
                  placeholder="Last name"
                  value={lastName}
                  onChange={(event) => setLastName(event.target.value)}
                />
              </TextField>
            </AccountRow>
            {error ? (
              <Typography type="body-sm" className="py-3 text-danger">
                {error}
              </Typography>
            ) : null}
            <div className="flex items-center justify-end gap-3 py-3">
              {saved && !error ? (
                <Typography type="body-xs" color="muted">
                  Saved
                </Typography>
              ) : null}
              <Button
                size="sm"
                variant="primary"
                isPending={saving}
                isDisabled={saving}
                onPress={() => void handleSave()}
              >
                Save profile
              </Button>
            </div>
          </Section>
          ) : null}

          {section === 'security' ? (
          <Section id="security" title="Security" description="How you sign in to admin.">
            <AccountRow label="Email" description="Used to sign in. Contact support to change it.">
              <Typography type="body-sm" className="sm:text-right">
                {email || 'No email on this account'}
              </Typography>
            </AccountRow>
            <AccountRow label="Password" description="Update the password for this account.">
              <div className="sm:flex sm:justify-end">
                <Button size="sm" variant="outline" onPress={() => setPasswordOpen(true)}>
                  Change password
                </Button>
              </div>
            </AccountRow>
            <AccountRow label="Two-factor" description="A second step at sign-in. Not available yet.">
              <div className="sm:flex sm:justify-end">
                <Button size="sm" variant="outline" isDisabled>
                  Set up
                </Button>
              </div>
            </AccountRow>
            <AccountRow label="Passkey" description="Sign in with a device key. Not available yet.">
              <div className="sm:flex sm:justify-end">
                <Button size="sm" variant="outline" isDisabled>
                  Add passkey
                </Button>
              </div>
            </AccountRow>
          </Section>
          ) : null}

          {section === 'sessions' ? (
          <div id="sessions" role="tabpanel" aria-labelledby="account-tab-sessions">
            {session?.user.id ? <SettingsDevices userId={session.user.id} /> : null}
          </div>
          ) : null}

          {section === 'preferences' ? (
          <Section id="preferences" title="Preferences" description="How admin looks on this browser.">
            <AccountRow label="Theme" description="Light, dark, or follow the system.">
              <FieldSelect
                placeholder="Theme"
                selectedKey={mounted ? themeKey : 'system'}
                onChange={setTheme}
                items={[
                  { id: 'light', name: 'Light' },
                  { id: 'dark', name: 'Dark' },
                  { id: 'system', name: 'System' },
                ]}
              />
            </AccountRow>
          </Section>
          ) : null}

          {section === 'access' ? (
          <Section id="access" title="Access" description="Leave admin, or remove this account.">
            <AccountRow label="Sign out" description="Ends this session on this browser.">
              <div className="sm:flex sm:justify-end">
                <Button size="sm" variant="outline" isPending={loggingOut} onPress={() => void handleLogout()}>
                  Sign out
                </Button>
              </div>
            </AccountRow>
            <AccountRow
              label="Delete account"
              description="Removes this account and the data stored with it."
            >
              <div className="sm:flex sm:justify-end">
                <Button size="sm" variant="danger" onPress={() => setDeleteOpen(true)}>
                  Delete account
                </Button>
              </div>
            </AccountRow>
          </Section>
          ) : null}
        </div>
      </div>

      <ChoosePhotoModal
        isOpen={photoOpen}
        onClose={() => setPhotoOpen(false)}
        saving={photoSaving}
        error={photoError}
        onFile={(file) => void handlePhotoPick(file)}
      />
      <ChangePasswordModal isOpen={passwordOpen} onClose={() => setPasswordOpen(false)} />
      <DeleteAccountModal isOpen={deleteOpen} onClose={() => setDeleteOpen(false)} email={email} />
    </AdminPage>
  );
}
