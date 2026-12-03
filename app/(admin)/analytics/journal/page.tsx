'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, Table, Typography } from '@heroui/react';
import { AdminNotice } from '@/components/admin/AdminNotice';
import { useAdminActor } from '@/components/admin/useAdminActor';
import { AdminTableSkeleton } from '@/components/admin/AdminLoaders';
import { AdminPage } from '@/components/admin/AdminShell';
import { CatalogTitle, ContentDirectory } from '@/components/admin/content/shared/ContentDirectory';
import { SearchBox } from '@/components/admin/content/shared/SearchBox';
import { TableRowActions } from '@/components/admin/content/shared/TableRowActions';
import ErrorState from '@/components/layout/ErrorState';
import { themesIn, wordCount } from '@/lib/diaryThemes';
import { HOME_CHECK_IN_DIARY_TITLE } from '@/lib/homeCheckIn';
import Modal from '@/components/ui/Modal';

type JournalEntry = {
  id: string;
  email: string;
  entryDate: string;
  title: string;
  body: string;
  mood: string | null;
};

type EntryKind = 'note' | 'check-in';
type KindFilter = 'all' | EntryKind;

function formatDay(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  if (!year || !month || !day) return iso;
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function entryKind(entry: JournalEntry): EntryKind {
  return entry.title === HOME_CHECK_IN_DIARY_TITLE ? 'check-in' : 'note';
}

function kindLabel(kind: EntryKind): string {
  return kind === 'check-in' ? 'Check-in' : 'Note';
}

function excerpt(body: string): string {
  const line = body.replace(/\s+/g, ' ').trim();
  if (line.length <= 110) return line;
  return `${line.slice(0, 107)}…`;
}

export default function ManageJournalPage() {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState<KindFilter>('all');
  const [person, setPerson] = useState<string | null>(null);
  const [open, setOpen] = useState<JournalEntry | null>(null);
  const [pendingDelete, setPendingDelete] = useState<JournalEntry | null>(null);
  const [deleting, setDeleting] = useState(false);
  const actor = useAdminActor();
  const canDelete = actor?.tier !== 1;

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    fetch('/api/admin/journal')
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || 'Could not load journal entries.');
        return json as { entries: JournalEntry[] };
      })
      .then((payload) => setEntries(payload.entries ?? []))
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load journal entries.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onSearch = useCallback((value: string) => setSearch(value), []);

  const people = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of entries) counts.set(entry.email, (counts.get(entry.email) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [entries]);

  const counts = useMemo(
    () => ({
      all: entries.length,
      note: entries.filter((entry) => entryKind(entry) === 'note').length,
      'check-in': entries.filter((entry) => entryKind(entry) === 'check-in').length,
    }),
    [entries]
  );

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (kind !== 'all' && entryKind(entry) !== kind) return false;
      if (person && entry.email !== person) return false;
      if (!term) return true;
      const themes = themesIn(entry.body).join(' ');
      return [entry.title, entry.email, entry.body, entry.mood ?? '', entry.entryDate, themes].some((value) =>
        value.toLowerCase().includes(term)
      );
    });
  }, [entries, kind, person, search]);

  const remove = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/journal?id=${encodeURIComponent(pendingDelete.id)}`, {
        method: 'DELETE',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not delete that entry.');
      setEntries((current) => current.filter((entry) => entry.id !== pendingDelete.id));
      if (open?.id === pendingDelete.id) setOpen(null);
      setPendingDelete(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete that entry.');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <AdminPage>
        <AdminTableSkeleton />
      </AdminPage>
    );
  }

  if (error && entries.length === 0) {
    return (
      <ErrorState
        title="Journal entries unavailable"
        description={error}
        onRetry={load}
        homeHref="/dashboard"
        homeLabel="Dashboard"
      />
    );
  }

  const filters: { id: KindFilter; label: string }[] = [
    { id: 'all', label: 'All entries' },
    { id: 'note', label: 'Notes' },
    { id: 'check-in', label: 'Check-ins' },
  ];

  return (
    <AdminPage>
      <AdminNotice
        id="journal-check-ins"
        title="Check-ins and notes share this list"
        detail="A check-in is the short daily entry. Everything else is a note."
        actionLabel="Show check-ins"
        onAction={() => {
          setKind('check-in');
          setPerson(null);
        }}
      />
      <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-12">
        <aside className="flex flex-col gap-8 lg:sticky lg:top-6">
          <SearchBox placeholder="Search journal entries" onSearch={onSearch} />
          <section className="flex flex-col">
            {filters.map((item) => {
              const selected = kind === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setKind(item.id);
                    setPerson(null);
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-start text-sm transition-colors ${
                    selected ? 'bg-default/50 text-foreground' : 'text-muted hover:bg-default/30 hover:text-foreground'
                  }`}
                >
                  <span>{item.label}</span>
                  <span className="tabular-nums">{counts[item.id]}</span>
                </button>
              );
            })}
          </section>
          {people.length > 0 ? (
            <section className="flex flex-col gap-1">
              <h2 className="px-3 pb-1 text-sm font-medium">People</h2>
              {people.map(([email, count]) => {
                const selected = person === email;
                return (
                  <button
                    key={email}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setPerson(selected ? null : email)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-start text-sm transition-colors ${
                      selected ? 'bg-default/50 text-foreground' : 'text-muted hover:bg-default/30 hover:text-foreground'
                    }`}
                  >
                    <span className="min-w-0 truncate">{email}</span>
                    <span className="shrink-0 tabular-nums">{count}</span>
                  </button>
                );
              })}
            </section>
          ) : null}
        </aside>

        <div className="min-w-0">
          {error ? <p className="mb-4 text-sm text-red-600">{error}</p> : null}
          <ContentDirectory>
            <Table variant="secondary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Journal entries">
                  <Table.Header>
                    <Table.Column isRowHeader>Entry</Table.Column>
                    <Table.Column>Person</Table.Column>
                    <Table.Column>Kind</Table.Column>
                    <Table.Column>Words</Table.Column>
                    <Table.Column>Date</Table.Column>
                    <Table.Column>Mood</Table.Column>
                    <Table.Column>Actions</Table.Column>
                  </Table.Header>
                  <Table.Body renderEmptyState={() => 'No journal entries.'}>
                    {rows.map((entry) => {
                      const kindName = entryKind(entry);
                      const words = wordCount(entry.body);
                      return (
                        <Table.Row key={entry.id} id={entry.id}>
                          <Table.Cell>
                            <CatalogTitle
                              title={entry.title}
                              detail={excerpt(entry.body)}
                              onOpen={() => setOpen(entry)}
                            />
                          </Table.Cell>
                          <Table.Cell>{entry.email}</Table.Cell>
                          <Table.Cell>{kindLabel(kindName)}</Table.Cell>
                          <Table.Cell>{words === 1 ? '1 word' : `${words} words`}</Table.Cell>
                          <Table.Cell>{formatDay(entry.entryDate)}</Table.Cell>
                          <Table.Cell>{entry.mood ?? 'Not set'}</Table.Cell>
                          <Table.Cell>
                            {canDelete ? (
                              <TableRowActions name={entry.title} onDelete={() => setPendingDelete(entry)} />
                            ) : null}
                          </Table.Cell>
                        </Table.Row>
                      );
                    })}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
          </ContentDirectory>
        </div>
      </div>

      <Modal isOpen={open != null} onClose={() => setOpen(null)} title={open?.title ?? 'Journal entry'} size="lg">
        {open ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted">
              {open.email} · {kindLabel(entryKind(open))} · {formatDay(open.entryDate)} ·{' '}
              {wordCount(open.body) === 1 ? '1 word' : `${wordCount(open.body)} words`}
              {open.mood ? ` · ${open.mood}` : ''}
            </p>
            {themesIn(open.body).length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {themesIn(open.body).map((theme) => (
                  <span key={theme} className="rounded-full bg-default/50 px-2.5 py-1 text-xs">
                    #{theme}
                  </span>
                ))}
              </div>
            ) : null}
            <Typography type="body-sm" className="whitespace-pre-wrap">
              {open.body}
            </Typography>
          </div>
        ) : null}
      </Modal>

      <Modal
        isOpen={pendingDelete != null}
        onClose={() => {
          if (!deleting) setPendingDelete(null);
        }}
        title="Delete entry"
        size="sm"
      >
        <Typography type="body-sm" color="muted" className="mb-6">
          This removes the journal entry for {pendingDelete?.email ?? 'this person'}.
        </Typography>
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="outline" isDisabled={deleting} onPress={() => setPendingDelete(null)}>
            Cancel
          </Button>
          <Button size="sm" variant="danger" isDisabled={deleting} onPress={() => void remove()}>
            {deleting ? 'Deleting…' : 'Delete'}
          </Button>
        </div>
      </Modal>
    </AdminPage>
  );
}
