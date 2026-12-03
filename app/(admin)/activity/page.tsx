'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Dropdown, Table, Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDown01Icon } from '@hugeicons/core-free-icons';
import { AdminTableSkeleton } from '@/components/admin/AdminLoaders';
import { AdminPage } from '@/components/admin/AdminShell';
import { CatalogTitle, ContentDirectory } from '@/components/admin/content/shared/ContentDirectory';
import { SearchBox } from '@/components/admin/content/shared/SearchBox';
import { ExportButton } from '@/components/admin/ExportButton';
import ErrorState from '@/components/layout/ErrorState';
import Modal from '@/components/ui/Modal';

type ActivityRow = {
  id: string;
  email: string;
  action: string;
  area: string;
  title: string;
  summary: string;
  at: string;
};

type OtherAdmin = {
  email: string;
  tier: 0 | 1;
};

const FILTERS = [
  'All',
  'Modules',
  'Chapters',
  'Questionnaires',
  'Workbooks',
  'Badges',
  'Themes',
  'Journal',
  'Accounts',
  'Announcements',
  'Broadcasts',
  'Moderation',
  'Platform',
  'Pricing',
  'Messages',
  'Exports',
] as const;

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

function personLabel(email: string): string {
  return email.trim() ? email : 'Unknown';
}

function ActivityMenu({
  label,
  value,
  items,
  selectedId,
  onSelect,
}: {
  label: string;
  value: string;
  items: { id: string; label: string; count: number }[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <Dropdown>
      <Dropdown.Trigger className="inline-flex h-10 max-w-full items-center gap-2.5 rounded-xl bg-default/40 px-3 text-sm text-foreground outline-none data-[pressed=true]:transform-none! active:transform-none!">
        <span className="shrink-0 text-muted">{label}</span>
        <span className="min-w-0 max-w-44 truncate">{value}</span>
        <HugeiconsIcon icon={ArrowDown01Icon} size={14} strokeWidth={1.75} className="shrink-0 text-muted" />
      </Dropdown.Trigger>
      <Dropdown.Popover placement="bottom end" className="min-w-56">
        <Dropdown.Menu aria-label={label} onAction={(key) => onSelect(String(key))} className="max-h-80 overflow-y-auto">
          {items.map((item) => (
            <Dropdown.Item
              key={item.id}
              id={item.id}
              textValue={item.label}
              className={item.id === selectedId ? 'bg-foreground/8' : undefined}
            >
              <span className="min-w-0 truncate text-sm">{item.label}</span>
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

export default function ActivityPage() {
  const [entries, setEntries] = useState<ActivityRow[]>([]);
  const [admins, setAdmins] = useState<OtherAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [area, setArea] = useState<AreaFilter>('All');
  const [person, setPerson] = useState<string | null>(null);
  const [open, setOpen] = useState<ActivityRow | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    fetch('/api/admin/activity')
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || 'Could not load the activity log.');
        return json as { entries: ActivityRow[]; admins: OtherAdmin[] };
      })
      .then((payload) => {
        setEntries(payload.entries ?? []);
        setAdmins(payload.admins ?? []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load the activity log.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onSearch = useCallback((value: string) => setSearch(value), []);

  const areaCounts = useMemo(() => {
    const next: Record<string, number> = { All: entries.length };
    for (const name of FILTERS) {
      if (name === 'All') continue;
      next[name] = entries.filter((entry) => entry.area === name).length;
    }
    return next;
  }, [entries]);

  const people = useMemo(() => {
    const tally = new Map<string, number>();
    for (const admin of admins) tally.set(admin.email, 0);
    for (const entry of entries) {
      const name = personLabel(entry.email);
      tally.set(name, (tally.get(name) ?? 0) + 1);
    }
    return [...tally.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [admins, entries]);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (area !== 'All' && entry.area !== area) return false;
      if (person && personLabel(entry.email) !== person) return false;
      if (!term) return true;
      return [entry.title, entry.summary, entry.area, personLabel(entry.email), entry.action].some((value) =>
        value.toLowerCase().includes(term)
      );
    });
  }, [area, entries, person, search]);

  if (loading && entries.length === 0 && !error) {
    return (
      <AdminPage>
        <AdminTableSkeleton />
      </AdminPage>
    );
  }

  if (error && entries.length === 0) {
    return (
      <ErrorState title="Activity unavailable" description={error} onRetry={load} homeHref="/dashboard" homeLabel="Dashboard" />
    );
  }

  return (
    <AdminPage>
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <SearchBox placeholder="Search logs" onSearch={onSearch} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ActivityMenu
              label="Admin"
              value={person ?? 'All admins'}
              selectedId={person ?? 'all'}
              onSelect={(id) => setPerson(id === 'all' ? null : id)}
              items={[
                { id: 'all', label: 'All admins', count: entries.length },
                ...people.map(([email, count]) => ({ id: email, label: email, count })),
              ]}
            />
            <ActivityMenu
              label="Area"
              value={area === 'All' ? 'All areas' : area}
              selectedId={area}
              onSelect={(id) => setArea(id as AreaFilter)}
              items={FILTERS.map((item) => ({
                id: item,
                label: item === 'All' ? 'All areas' : item,
                count: areaCounts[item] ?? 0,
              }))}
            />
            <ExportButton href="/api/admin/export/activity?days=90" />
          </div>
        </div>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <ContentDirectory>
            <Table variant="secondary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Admin activity">
                  <Table.Header>
                    <Table.Column isRowHeader>Change</Table.Column>
                    <Table.Column>Area</Table.Column>
                    <Table.Column>Admin</Table.Column>
                    <Table.Column>When</Table.Column>
                  </Table.Header>
                  <Table.Body
                    renderEmptyState={() => (
                      <Typography type="body-sm" color="muted">
                        {person ? 'No changes from this admin yet.' : 'No changes from other admins yet.'}
                      </Typography>
                    )}
                  >
                    {rows.map((entry) => (
                      <Table.Row key={entry.id} id={entry.id}>
                        <Table.Cell>
                          <CatalogTitle
                            title={entry.title || 'Change'}
                            detail={entry.summary}
                            onOpen={() => setOpen(entry)}
                          />
                        </Table.Cell>
                        <Table.Cell>{entry.area}</Table.Cell>
                        <Table.Cell>{personLabel(entry.email)}</Table.Cell>
                        <Table.Cell>{formatWhen(entry.at)}</Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
        </ContentDirectory>
      </div>

      <Modal isOpen={open != null} onClose={() => setOpen(null)} title={open ? open.title || 'Change' : 'Change'} size="md">
        {open ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted">
              {personLabel(open.email)} · {open.area} · {formatWhen(open.at)}
            </p>
            <Typography type="body-sm">{open.summary}</Typography>
          </div>
        ) : null}
      </Modal>
    </AdminPage>
  );
}
