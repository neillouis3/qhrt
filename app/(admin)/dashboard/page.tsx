'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Table, Typography, buttonVariants } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Activity01Icon, Tick02Icon, UserMultiple02Icon } from '@hugeicons/core-free-icons';
import { AdminNotice } from '@/components/admin/AdminNotice';
import { AdminPage } from '@/components/admin/AdminShell';
import { AdminTableSkeleton } from '@/components/admin/AdminLoaders';
import { InsightCard, type InsightTone } from '@/components/admin/InsightCard';
import { CatalogTitle, ContentDirectory } from '@/components/admin/content/shared/ContentDirectory';
import ErrorState from '@/components/layout/ErrorState';

type Person = { id: string; name: string; email: string };
type QueueItem = Person & { reason: string };
type GroupId = 'stalled' | 'showed-up' | 'finished';
type Group = { id: GroupId; label: string; detail: string; count: number; people: Person[] };

const GROUP_META: Record<GroupId, { tone: InsightTone; icon: typeof UserMultiple02Icon }> = {
  stalled: { tone: 'bloom', icon: Activity01Icon },
  'showed-up': { tone: 'meadow', icon: UserMultiple02Icon },
  finished: { tone: 'mist', icon: Tick02Icon },
};

export default function AdminDashboard() {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [active, setActive] = useState<GroupId>('stalled');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    fetch('/api/admin/attention')
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || 'Could not load people.');
        return json as { queue: QueueItem[]; groups: Group[] };
      })
      .then((payload) => {
        setQueue(payload.queue ?? []);
        setGroups(payload.groups ?? []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load people.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <AdminPage>
        <AdminTableSkeleton toolbar={false} />
      </AdminPage>
    );
  }

  if (error) {
    return (
      <ErrorState title="Dashboard unavailable" description={error} onRetry={load} homeHref="/dashboard" homeLabel="Dashboard" />
    );
  }

  const orderedGroups: Group[] = [
    groups.find((g) => g.id === 'stalled'),
    groups.find((g) => g.id === 'showed-up'),
    groups.find((g) => g.id === 'finished'),
  ].filter((g): g is Group => Boolean(g));

  const currentGroup = orderedGroups.find((g) => g.id === active) ?? orderedGroups[0];
  const isQueue = active === 'stalled';
  const allRows: Array<Person & { reason?: string }> = isQueue ? queue : (currentGroup?.people ?? []);
  const rows = allRows.slice(0, 5);

  return (
    <AdminPage>
      <div className="flex flex-col gap-8">
        <AdminNotice
          id="dashboard-queue"
          title="Start with who needs a look"
          detail="Paid and never started, high intake stress, one sign-in, or a lesson left half finished."
          actionLabel={queue[0] ? 'Open the first account' : 'Open users'}
          href={queue[0] ? `/users/${queue[0].id}` : '/users'}
        />

        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {orderedGroups.map((group) => {
            const meta = GROUP_META[group.id] ?? GROUP_META.stalled;
            const title = group.id === 'stalled' ? 'Needs a look' : group.label;
            return (
              <InsightCard
                key={group.id}
                tone={meta.tone}
                label={title}
                value={group.count.toLocaleString()}
                hint={group.detail}
                icon={<HugeiconsIcon icon={meta.icon} size={16} strokeWidth={1.5} />}
                active={active === group.id}
                onPress={() => setActive(group.id)}
              />
            );
          })}
        </section>

        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <Typography type="body">
                {isQueue ? 'Needs a look' : (currentGroup?.label ?? 'People')}
              </Typography>
              <Typography type="body-xs" color="muted" className="mt-1">
                {currentGroup?.detail}
              </Typography>
            </div>
            {isQueue && queue.length > 5 ? (
              <Link href="/dashboard/needs-a-look" className="text-sm text-foreground hover:opacity-70">
                Show all ({queue.length})
              </Link>
            ) : null}
          </div>

          <ContentDirectory>
            <Table variant="secondary">
              <Table.ScrollContainer>
                <Table.Content aria-label={isQueue ? 'Needs a look' : (currentGroup?.label ?? 'People')}>
                  <Table.Header>
                    <Table.Column isRowHeader>Person</Table.Column>
                    {isQueue ? <Table.Column>Why</Table.Column> : null}
                    <Table.Column className="w-28 text-right">Account</Table.Column>
                  </Table.Header>
                  <Table.Body
                    renderEmptyState={() =>
                      isQueue ? 'Nobody needs a look today.' : 'No one in this group yet.'
                    }
                  >
                    {rows.map((person) => (
                      <Table.Row key={person.id} id={person.id}>
                        <Table.Cell>
                          <Link href={`/users/${person.id}`} className="block hover:opacity-75">
                            <CatalogTitle title={person.name} detail={person.email} />
                          </Link>
                        </Table.Cell>
                        {isQueue ? (
                          <Table.Cell>
                            <span className="text-sm text-muted">{person.reason}</span>
                          </Table.Cell>
                        ) : null}
                        <Table.Cell className="text-right">
                          <Link
                            href={`/users/${person.id}`}
                            className={buttonVariants({ size: 'sm', variant: 'outline' })}
                          >
                            Open
                          </Link>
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
