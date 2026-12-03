'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Table, Typography, buttonVariants } from '@heroui/react';
import { AdminPage } from '@/components/admin/AdminShell';
import { AdminTableSkeleton } from '@/components/admin/AdminLoaders';
import { CatalogTitle, ContentDirectory } from '@/components/admin/content/shared/ContentDirectory';
import { SearchBox } from '@/components/admin/content/shared/SearchBox';
import ErrorState from '@/components/layout/ErrorState';

type QueueItem = { id: string; name: string; email: string; reason: string };

export default function NeedsALookPage() {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    fetch('/api/admin/attention')
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || 'Could not load queue.');
        return json as { queue: QueueItem[] };
      })
      .then((payload) => setQueue(payload.queue ?? []))
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load queue.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <AdminPage>
        <AdminTableSkeleton />
      </AdminPage>
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Queue unavailable"
        description={error}
        onRetry={load}
        homeHref="/dashboard"
        homeLabel="Dashboard"
      />
    );
  }

  const term = search.trim().toLowerCase();
  const rows = term
    ? queue.filter(
        (p) =>
          p.name.toLowerCase().includes(term) ||
          p.email.toLowerCase().includes(term) ||
          p.reason.toLowerCase().includes(term)
      )
    : queue;

  return (
    <AdminPage>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Typography type="body">Needs a look</Typography>
            <Typography type="body-xs" color="muted" className="mt-1">
              Paid and never started, high intake stress, one sign-in, or a lesson left half finished.
            </Typography>
          </div>
          <div className="w-full sm:w-72">
            <SearchBox placeholder="Search people or reason" onSearch={setSearch} />
          </div>
        </div>

        <ContentDirectory>
          <Table variant="secondary">
            <Table.ScrollContainer>
              <Table.Content aria-label="Needs a look">
                <Table.Header>
                  <Table.Column isRowHeader>Person</Table.Column>
                  <Table.Column>Why</Table.Column>
                  <Table.Column className="w-28 text-right">Account</Table.Column>
                </Table.Header>
                <Table.Body renderEmptyState={() => 'Nobody matches.'}>
                  {rows.map((person) => (
                    <Table.Row key={person.id} id={person.id}>
                      <Table.Cell>
                        <Link href={`/users/${person.id}`} className="block hover:opacity-75">
                          <CatalogTitle title={person.name} detail={person.email} />
                        </Link>
                      </Table.Cell>
                      <Table.Cell>
                        <span className="text-sm text-muted">{person.reason}</span>
                      </Table.Cell>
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
      </div>
    </AdminPage>
  );
}
