'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Dropdown, Table, Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDown01Icon } from '@hugeicons/core-free-icons';
import { AdminTableSkeleton } from '@/components/admin/AdminLoaders';
import { AdminPage } from '@/components/admin/AdminShell';
import { CatalogTitle, ContentDirectory } from '@/components/admin/content/shared/ContentDirectory';
import { SearchBox } from '@/components/admin/content/shared/SearchBox';
import ErrorState from '@/components/layout/ErrorState';
import Modal from '@/components/ui/Modal';

type ActivityRow = {
  id: string;
  action: string;
  area: string;
  title: string;
  summary: string;
  at: string;
};

const FILTERS = ['All', 'Modules', 'Chapters', 'Questionnaires', 'Workbooks', 'Badges', 'Themes', 'Journal', 'Accounts'] as const;

type AreaFilter = (typeof FILTERS)[number];

function formatWhen(iso: string): string {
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

export default function YourActivityPage() {
  const [entries, setEntries] = useState<ActivityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [area, setArea] = useState<AreaFilter>('All');
  const [open, setOpen] = useState<ActivityRow | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    fetch('/api/admin/activity?scope=mine')
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || 'Could not load your activity.');
        return json as { entries: ActivityRow[] };
      })
      .then((payload) => setEntries(payload.entries ?? []))
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load your activity.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onSearch = useCallback((value: string) => setSearch(value), []);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (area !== 'All' && entry.area !== area) return false;
      if (!term) return true;
      return [entry.title, entry.summary, entry.area, entry.action].some((value) => value.toLowerCase().includes(term));
    });
  }, [area, entries, search]);

  if (loading && entries.length === 0 && !error) {
    return (
      <AdminPage>
        <AdminTableSkeleton />
      </AdminPage>
    );
  }

  if (error && entries.length === 0) {
    return (
      <ErrorState title="Your activity is unavailable" description={error} onRetry={load} homeHref="/dashboard" homeLabel="Dashboard" />
    );
  }

  return (
    <AdminPage>
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <SearchBox placeholder="Search your changes" onSearch={onSearch} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Dropdown>
              <Dropdown.Trigger className="inline-flex h-10 max-w-full items-center gap-2.5 rounded-xl bg-default/40 px-3 text-sm text-foreground outline-none data-[pressed=true]:transform-none! active:transform-none!">
                <span className="shrink-0 text-muted">Area</span>
                <span className="min-w-0 max-w-44 truncate">{area === 'All' ? 'All areas' : area}</span>
                <HugeiconsIcon icon={ArrowDown01Icon} size={14} strokeWidth={1.75} className="shrink-0 text-muted" />
              </Dropdown.Trigger>
              <Dropdown.Popover placement="bottom end" className="min-w-56">
                <Dropdown.Menu aria-label="Area" onAction={(key) => setArea(String(key) as AreaFilter)} className="max-h-80 overflow-y-auto">
                  {FILTERS.map((item) => (
                    <Dropdown.Item
                      key={item}
                      id={item}
                      textValue={item === 'All' ? 'All areas' : item}
                      className={area === item ? 'bg-foreground/8' : undefined}
                    >
                      <span className="text-sm">{item === 'All' ? 'All areas' : item}</span>
                    </Dropdown.Item>
                  ))}
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown>
          </div>
        </div>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <ContentDirectory>
          <Table variant="secondary">
            <Table.ScrollContainer>
              <Table.Content aria-label="Your activity">
                <Table.Header>
                  <Table.Column isRowHeader>Change</Table.Column>
                  <Table.Column>Area</Table.Column>
                  <Table.Column>When</Table.Column>
                </Table.Header>
                <Table.Body renderEmptyState={() => 'You have not changed anything yet.'}>
                  {rows.map((entry) => (
                    <Table.Row key={entry.id} id={entry.id}>
                      <Table.Cell>
                        <CatalogTitle title={entry.title || 'Change'} detail={entry.summary} onOpen={() => setOpen(entry)} />
                      </Table.Cell>
                      <Table.Cell>{entry.area}</Table.Cell>
                      <Table.Cell>{formatWhen(entry.at)}</Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Content>
            </Table.ScrollContainer>
          </Table>
        </ContentDirectory>
      </div>

      <Modal isOpen={open != null} onClose={() => setOpen(null)} title={open?.title || 'Change'} size="md">
        {open ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted">
              {open.area} · {formatWhen(open.at)}
            </p>
            <Typography type="body-sm">{open.summary}</Typography>
          </div>
        ) : null}
      </Modal>
    </AdminPage>
  );
}
