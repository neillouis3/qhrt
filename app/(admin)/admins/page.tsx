'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Button, Table, Typography } from '@heroui/react';
import { AdminTableSkeleton } from '@/components/admin/AdminLoaders';
import { AdminPage } from '@/components/admin/AdminShell';
import { ContentDirectory } from '@/components/admin/content/shared/ContentDirectory';
import { SearchBox } from '@/components/admin/content/shared/SearchBox';
import { useAdminActor } from '@/components/admin/useAdminActor';
import ErrorState from '@/components/layout/ErrorState';

type AdminRow = { id: string; email: string; tier: 0 | 1 };
type MemberRow = { id: string; email: string };
type ActivityRow = { id: string; email: string; summary: string; at: string };

function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function tierLabel(tier: 0 | 1) {
  return tier === 0 ? 'Main admin' : 'Content admin';
}

export default function AdminsPage() {
  const [admins, setAdmins] = useState<AdminRow[]>([]);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [focus, setFocus] = useState<string | null>(null);
  const actor = useAdminActor();

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    Promise.all([
      fetch('/api/admin/admins').then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || 'Could not load admins.');
        return json as { admins: AdminRow[]; members: MemberRow[] };
      }),
      fetch('/api/admin/activity').then(async (res) => {
        if (!res.ok) return { entries: [] as ActivityRow[] };
        return (await res.json()) as { entries?: ActivityRow[] };
      }),
    ])
      .then(([payload, log]) => {
        setAdmins(payload.admins ?? []);
        setMembers(payload.members ?? []);
        setActivity(log.entries ?? []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load admins.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onSearch = useCallback((value: string) => setSearch(value), []);

  const people = useMemo(() => {
    const term = search.trim().toLowerCase();
    return members.filter((member) => !term || member.email.toLowerCase().includes(term));
  }, [members, search]);

  const ownerCount = admins.filter((admin) => admin.tier === 0).length;
  const changes = useMemo(() => {
    const rows = focus ? activity.filter((entry) => entry.email === focus) : activity;
    return rows.slice(0, 12);
  }, [activity, focus]);

  const setTier = async (userId: string, tier: 0 | 1) => {
    setBusyId(userId);
    setError(null);
    try {
      const res = await fetch('/api/admin/admins', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, tier }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not change that tier.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change that tier.');
    } finally {
      setBusyId(null);
    }
  };

  const appoint = async (userId: string) => {
    setBusyId(userId);
    setError(null);
    try {
      const res = await fetch('/api/admin/admins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not appoint that admin.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not appoint that admin.');
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (userId: string) => {
    setBusyId(userId);
    setError(null);
    try {
      const res = await fetch('/api/admin/admins', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not remove that admin.');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove that admin.');
    } finally {
      setBusyId(null);
    }
  };

  if (loading && admins.length === 0 && !error) {
    return (
      <AdminPage>
        <AdminTableSkeleton />
      </AdminPage>
    );
  }

  if (error && admins.length === 0) {
    return (
      <ErrorState title="Admins unavailable" description={error} onRetry={load} homeHref="/dashboard" homeLabel="Dashboard" />
    );
  }

  return (
    <AdminPage>
      <div className="flex flex-col gap-10">
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <section className="flex flex-col gap-4">
          <h2 className="text-sm font-medium">Admins</h2>
          <ContentDirectory>
            <Table variant="secondary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Admins">
                  <Table.Header>
                    <Table.Column isRowHeader>Person</Table.Column>
                    <Table.Column>Tier</Table.Column>
                    <Table.Column>Latest change</Table.Column>
                    <Table.Column>Actions</Table.Column>
                  </Table.Header>
                  <Table.Body renderEmptyState={() => 'No admins yet.'}>
                    {admins.map((admin) => {
                      const mine = actor?.id === admin.id;
                      const latest = activity.find((entry) => entry.email === admin.email);
                      const onlyOwner = admin.tier === 0 && ownerCount <= 1;
                      return (
                      <Table.Row key={admin.id} id={admin.id}>
                        <Table.Cell>
                          <button type="button" className="text-left hover:opacity-70" onClick={() => setFocus(admin.email)}>
                            {admin.email}
                            {mine ? <span className="ml-2 text-xs text-muted">You</span> : null}
                          </button>
                        </Table.Cell>
                        <Table.Cell>{tierLabel(admin.tier)}</Table.Cell>
                        <Table.Cell>
                          {latest ? (
                            <span className="block max-w-xs truncate text-sm text-muted" title={latest.summary}>
                              {latest.summary}
                            </span>
                          ) : (
                            <span className="text-sm text-muted">No changes yet</span>
                          )}
                        </Table.Cell>
                        <Table.Cell>
                          {mine || onlyOwner ? (
                            <span className="text-sm text-muted">Appoints admins</span>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              {admin.tier === 1 ? (
                                <Button size="sm" variant="primary" isDisabled={busyId === admin.id} onPress={() => void setTier(admin.id, 0)}>
                                  Make main admin
                                </Button>
                              ) : (
                                <Button size="sm" variant="outline" isDisabled={busyId === admin.id} onPress={() => void setTier(admin.id, 1)}>
                                  Make content admin
                                </Button>
                              )}
                              <Button size="sm" variant="danger" isDisabled={busyId === admin.id} onPress={() => void remove(admin.id)}>
                                Remove
                              </Button>
                            </div>
                          )}
                        </Table.Cell>
                      </Table.Row>
                      );
                    })}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
          </ContentDirectory>
        </section>

        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-sm font-medium">{focus ? `Changes by ${focus}` : 'Recent changes'}</h2>
              <Typography type="body-xs" color="muted" className="mt-1">
                Appointments, content edits, and deletions. Choose an admin above to narrow this list.
              </Typography>
            </div>
            <div className="flex items-center gap-3">
              {focus ? (
                <button type="button" className="text-sm text-muted hover:text-foreground" onClick={() => setFocus(null)}>
                  Show everyone
                </button>
              ) : null}
              <Link href="/activity" className="text-sm text-foreground hover:opacity-70">
                Full log
              </Link>
            </div>
          </div>
          <ContentDirectory>
            <Table variant="secondary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Recent admin changes">
                  <Table.Header>
                    <Table.Column isRowHeader>When</Table.Column>
                    <Table.Column>Admin</Table.Column>
                    <Table.Column>Change</Table.Column>
                  </Table.Header>
                  <Table.Body renderEmptyState={() => 'No changes yet.'}>
                    {changes.map((entry) => (
                      <Table.Row key={entry.id} id={entry.id}>
                        <Table.Cell>{formatWhen(entry.at)}</Table.Cell>
                        <Table.Cell>{entry.email}</Table.Cell>
                        <Table.Cell>{entry.summary}</Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
          </ContentDirectory>
        </section>

        <section className="flex flex-col gap-4">
          <div>
            <h2 className="text-sm font-medium">Members</h2>
            <Typography type="body-xs" color="muted" className="mt-1">
              Appoint a member as a content admin. They can edit content. Only a main admin can appoint people, change a tier, or delete content.
            </Typography>
          </div>
          <SearchBox placeholder="Search members" onSearch={onSearch} />
          <ContentDirectory>
            <Table variant="secondary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Members">
                  <Table.Header>
                    <Table.Column isRowHeader>Person</Table.Column>
                    <Table.Column>Actions</Table.Column>
                  </Table.Header>
                  <Table.Body renderEmptyState={() => 'No members match.'}>
                    {people.map((member) => (
                      <Table.Row key={member.id} id={member.id}>
                        <Table.Cell>{member.email}</Table.Cell>
                        <Table.Cell>
                          <Button size="sm" variant="primary" isDisabled={busyId === member.id} onPress={() => void appoint(member.id)}>
                            Appoint
                          </Button>
                        </Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
          </ContentDirectory>
        </section>
      </div>
    </AdminPage>
  );
}
