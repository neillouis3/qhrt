'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, Card, Chip, Dropdown, Label, Table, Typography, buttonVariants } from '@heroui/react';
import { AdminAccountSkeleton } from '@/components/admin/AdminLoaders';
import { AdminPage } from '@/components/admin/AdminShell';
import { ContentDirectory } from '@/components/admin/content/shared/ContentDirectory';
import { USER_LOGS } from '@/components/admin/users/userLogPaths';
import { userLogCount, type UserLogs } from '@/components/admin/users/userLogs';
import ErrorState from '@/components/layout/ErrorState';
import Modal from '@/components/ui/Modal';

type Profile = {
  id: string;
  email: string;
  name: string;
  avatarAt: string | null;
  onboarding: [string, string][];
  role: string;
  tier: number | null;
  joinedAt: string;
  lastSignInAt: string | null;
  intakeCompleted: boolean;
  intakeDate: string | null;
  concern: string | null;
  sleep: string | null;
  goals: string | null;
  stressBefore: number | null;
  sessionsCompleted: number;
  lastSessionAt: string | null;
  avgStressBefore: number | null;
  avgStressAfter: number | null;
};

function formatWhen(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatDay(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function initials(name: string, email: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
  if (parts[0]) return parts[0].slice(0, 2).toUpperCase();
  return email.slice(0, 2).toUpperCase();
}

function roleLabel(profile: Profile): string {
  if (profile.role !== 'admin') return 'Member';
  return profile.tier === 1 ? 'Content admin' : 'Main admin';
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <Typography type="body-xs" color="muted">
        {label}
      </Typography>
      <Typography type="body-sm" className="whitespace-pre-line">
        {value}
      </Typography>
    </div>
  );
}

type PaymentInvoice = {
  key: string;
  title: string;
  at: string | null;
  amountCents: number;
  status: 'paid' | 'granted' | 'expired' | 'open' | 'failed' | 'refunded';
};

function money(cents: number): string {
  return (cents / 100).toLocaleString(undefined, { style: 'currency', currency: 'USD' });
}

function paymentStatus(status: PaymentInvoice['status']): string {
  if (status === 'paid') return 'Paid';
  if (status === 'granted') return 'Granted';
  if (status === 'expired') return 'Expired';
  if (status === 'failed') return 'Failed';
  if (status === 'refunded') return 'Refunded';
  return 'Open';
}

type AccountAction = 'reset' | 'promote' | 'demote' | 'delete';

export default function UserProfilePage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = use(params);
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [logs, setLogs] = useState<UserLogs | null>(null);
  const [invoices, setInvoices] = useState<PaymentInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<AccountAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [noteBusy, setNoteBusy] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    fetch(`/api/admin/users/${userId}`)
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || 'Could not load that account.');
        return json as { profile: Profile; logs: UserLogs; billing?: { invoices?: PaymentInvoice[] } };
      })
      .then((payload) => {
        setProfile(payload.profile);
        setLogs(payload.logs);
        setInvoices(payload.billing?.invoices ?? []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load that account.'))
      .finally(() => setLoading(false));
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    fetch(`/api/admin/users/${userId}/note`)
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) return;
        setNote(typeof json.body === 'string' ? json.body : '');
      })
      .catch(() => undefined);
  }, [userId]);

  const saveNote = async () => {
    setNoteBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}/note`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: note }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not save the note.');
      setNotice('Private note saved.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not save the note.');
    } finally {
      setNoteBusy(false);
    }
  };

  if (loading) {
    return (
      <AdminPage>
        <AdminAccountSkeleton />
      </AdminPage>
    );
  }

  if (error || !profile || !logs) {
    return (
      <ErrorState
        title="Account unavailable"
        description={error ?? 'Could not load that account.'}
        onRetry={load}
        homeHref="/users"
        homeLabel="Users"
      />
    );
  }

  const isMainAdmin = profile.role === 'admin' && profile.tier !== 1;
  const isContentAdmin = profile.role === 'admin' && profile.tier === 1;

  const runAction = async () => {
    if (!pending) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: pending === 'reset' ? 'POST' : pending === 'delete' ? 'DELETE' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          pending === 'promote'
            ? { userId: profile.id, role: 'admin' }
            : pending === 'demote'
              ? { userId: profile.id, role: 'user' }
              : { userId: profile.id }
        ),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not update that account.');
      if (pending === 'delete') {
        router.push('/users');
        return;
      }
      if (pending === 'promote') setProfile({ ...profile, role: 'admin', tier: 1 });
      if (pending === 'demote') setProfile({ ...profile, role: 'user', tier: null });
      setNotice(
        pending === 'reset'
          ? `Password reset sent to ${profile.email}.`
          : pending === 'promote'
            ? `${profile.email} is now a content admin.`
            : `${profile.email} is a member again.`
      );
      setPending(null);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not update that account.');
      setPending(null);
    } finally {
      setBusy(false);
    }
  };

  const confirmCopy: Record<AccountAction, { title: string; message: string; label: string; danger: boolean }> = {
    reset: {
      title: 'Reset password',
      message: `Send a password reset email to ${profile.email}.`,
      label: 'Send reset',
      danger: false,
    },
    promote: {
      title: 'Make content admin',
      message: `${profile.email} will be able to work on content. They will not be able to appoint admins.`,
      label: 'Make content admin',
      danger: false,
    },
    demote: {
      title: 'Remove admin access',
      message: `${profile.email} will go back to a member account.`,
      label: 'Remove access',
      danger: true,
    },
    delete: {
      title: 'Delete account',
      message: `This removes ${profile.email} and their account data.`,
      label: 'Delete account',
      danger: true,
    },
  };

  return (
    <AdminPage>
      <div className="flex flex-col gap-10">
        <section className="flex flex-col gap-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-center gap-4">
              {profile.avatarAt ? (
                <img
                  src={`/api/admin/users/${profile.id}/avatar?v=${encodeURIComponent(profile.avatarAt)}`}
                  alt=""
                  className="size-16 rounded-full object-cover"
                />
              ) : (
                <span className="grid size-16 place-items-center rounded-full bg-default/40 text-sm">
                  {initials(profile.name, profile.email)}
                </span>
              )}
              <Typography type="h3" weight="normal">
                {profile.name || profile.email}
              </Typography>
            </div>
          <Dropdown>
            <Dropdown.Trigger
              className={`${buttonVariants({ size: 'sm', variant: 'outline' })} data-[pressed=true]:transform-none! active:transform-none!`}
            >
              Actions
            </Dropdown.Trigger>
            <Dropdown.Popover placement="bottom end" className="min-w-52">
              <Dropdown.Menu
                aria-label="Account actions"
                onAction={(key) => setPending(String(key) as AccountAction)}
              >
                <Dropdown.Item id="reset" textValue="Reset password">
                  <Label>Reset password</Label>
                </Dropdown.Item>
                {profile.role === 'user' ? (
                  <Dropdown.Item id="promote" textValue="Make content admin">
                    <Label>Make content admin</Label>
                  </Dropdown.Item>
                ) : null}
                {isContentAdmin ? (
                  <Dropdown.Item id="demote" textValue="Remove admin access">
                    <Label>Remove admin access</Label>
                  </Dropdown.Item>
                ) : null}
                {isMainAdmin ? null : (
                  <Dropdown.Item id="delete" textValue="Delete account" variant="danger">
                    <Label>Delete account</Label>
                  </Dropdown.Item>
                )}
              </Dropdown.Menu>
            </Dropdown.Popover>
          </Dropdown>
          </div>
          {notice ? <p className="text-sm text-muted">{notice}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Chip size="sm" variant="soft">
              {roleLabel(profile)}
            </Chip>
            <Chip size="sm" variant="soft">
              {`Since ${formatDay(profile.joinedAt)}`}
            </Chip>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <div>
            <Typography type="body">Private note</Typography>
            <Typography type="body-xs" color="muted" className="mt-1">
              Only admins can read this. It stays off the member account.
            </Typography>
          </div>
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={4}
            placeholder="What you noticed about this person."
            className="w-full resize-y rounded-xl bg-default/30 px-4 py-3 text-sm outline-none"
          />
          <div className="flex items-center justify-end gap-3">
            <Button size="sm" variant="primary" isDisabled={noteBusy} onPress={() => void saveNote()}>
              {noteBusy ? 'Saving…' : 'Save note'}
            </Button>
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <Typography type="body">Personal information</Typography>
          <Card variant="transparent" className="bg-default/30">
            <Card.Content className="text-foreground">
              <div className="grid grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-3">
                <Fact label="Full name" value={profile.name || '—'} />
                <Fact label="Email" value={profile.email || '—'} />
                {profile.onboarding.map(([label, value]) => (
                  <Fact key={label} label={label} value={value} />
                ))}
              </div>
            </Card.Content>
          </Card>
        </section>
        <section className="flex flex-col gap-4">
          <Typography type="body">Sessions</Typography>
          <Card variant="transparent" className="bg-default/30">
            <Card.Content className="text-foreground">
              <div className="grid grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-3">
                <Fact label="Last active" value={formatWhen(profile.lastSignInAt)} />
                <Fact label="Sessions" value={String(Math.max(profile.sessionsCompleted, logs.lessons.length))} />
                <Fact label="Last session" value={formatWhen(profile.lastSessionAt || logs.lessons[0]?.at || null)} />
                <Fact
                  label="Stress"
                  value={
                    profile.avgStressBefore == null
                      ? '—'
                      : `${profile.avgStressBefore.toFixed(1)} before, ${profile.avgStressAfter?.toFixed(1) ?? '—'} after`
                  }
                />
              </div>
            </Card.Content>
          </Card>
        </section>

        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <Typography type="body">Payment history</Typography>
            <Link href={`/users/${profile.id}/billing`} className={buttonVariants({ size: 'sm', variant: 'outline' })}>
              Show history
            </Link>
          </div>
          {invoices.length === 0 ? (
            <div className="flex flex-col gap-1">
              <span className="text-sm">No payments yet</span>
              <span className="text-xs text-muted">Packages show up here after this account pays.</span>
            </div>
          ) : (
            <ContentDirectory>
              <Table variant="secondary">
                <Table.ScrollContainer>
                  <Table.Content aria-label="Payment history">
                    <Table.Header>
                      <Table.Column isRowHeader>Package</Table.Column>
                      <Table.Column>Date</Table.Column>
                      <Table.Column>Amount</Table.Column>
                      <Table.Column>Status</Table.Column>
                    </Table.Header>
                    <Table.Body>
                      {invoices.slice(0, 3).map((invoice) => (
                        <Table.Row key={invoice.key} id={invoice.key}>
                          <Table.Cell>{invoice.title}</Table.Cell>
                          <Table.Cell>{formatDay(invoice.at)}</Table.Cell>
                          <Table.Cell>{money(invoice.amountCents)}</Table.Cell>
                          <Table.Cell>{paymentStatus(invoice.status)}</Table.Cell>
                        </Table.Row>
                      ))}
                    </Table.Body>
                  </Table.Content>
                </Table.ScrollContainer>
              </Table>
            </ContentDirectory>
          )}
        </section>

        <section className="flex flex-col gap-4">
          <Typography type="body">Records</Typography>
          <Link
            href={`/users/${profile.id}/intake`}
            className="flex items-center justify-between gap-4 rounded-xl bg-default/30 px-4 py-3 text-sm transition-colors hover:bg-default/50"
          >
            <span>Intake</span>
            <span className="text-muted">{profile.intakeCompleted ? 'Done' : 'Pending'}</span>
          </Link>
          {USER_LOGS.map((item) => (
            <Link
              key={item.slug}
              href={`/users/${profile.id}/${item.slug}`}
              className="flex items-center justify-between gap-4 rounded-xl bg-default/30 px-4 py-3 text-sm transition-colors hover:bg-default/50"
            >
              <span>{item.label}</span>
              <span className="text-muted tabular-nums">{userLogCount(logs, item.slug)}</span>
            </Link>
          ))}
        </section>
      </div>

      <Modal
        isOpen={pending != null}
        onClose={() => {
          if (!busy) setPending(null);
        }}
        title={pending ? confirmCopy[pending].title : 'Account'}
        size="sm"
      >
        {pending ? (
          <div>
            <Typography type="body-sm" color="muted" className="mb-6">
              {confirmCopy[pending].message}
            </Typography>
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="outline" isDisabled={busy} onPress={() => setPending(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                variant={confirmCopy[pending].danger ? 'danger' : 'primary'}
                isDisabled={busy}
                onPress={() => void runAction()}
              >
                {busy ? 'Working…' : confirmCopy[pending].label}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </AdminPage>
  );
}
