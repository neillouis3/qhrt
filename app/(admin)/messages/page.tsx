'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Button, Chip, Typography } from '@heroui/react';
import { AdminPage } from '@/components/admin/AdminShell';
import { AdminTableSkeleton } from '@/components/admin/AdminLoaders';
import { SearchBox } from '@/components/admin/content/shared/SearchBox';
import { EmptyState, FilterPills, formatAdminDate, sendJson } from '@/components/admin/platform/PlatformUi';
import { ChatThread } from '@/components/support/ChatThread';
import { SavedRepliesMenu } from '@/components/support/SavedRepliesMenu';
import {
  formatChatTime,
  formatWaiting,
  threadTitle,
  type SupportTeammate,
  type SupportThread,
} from '@/lib/supportShared';

type Filter = 'waiting' | 'mine' | 'unassigned' | 'open' | 'closed' | 'all';

const POLL_MS = 30_000;
const HOUR = 3_600_000;

function waitTone(since: string, now: number): string {
  const waited = now - Date.parse(since);
  if (waited >= 24 * HOUR) return 'text-danger';
  if (waited >= 4 * HOUR) return 'text-warning';
  return 'text-muted';
}

function statusChip(thread: SupportThread): { label: string; color: 'warning' | 'success' | 'default' } {
  if (thread.status === 'closed') return { label: 'Closed', color: 'default' };
  if (thread.lastAuthor === 'member') {
    return { label: thread.needsReply ? 'New' : 'Needs reply', color: 'warning' };
  }
  return { label: 'Replied', color: 'success' };
}

export default function AdminMessagesPage() {
  const [threads, setThreads] = useState<SupportThread[]>([]);
  const [threaded, setThreaded] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('waiting');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [team, setTeam] = useState<SupportTeammate[]>([]);
  const [me, setMe] = useState('');
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/support', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not load messages.');
      setThreads(Array.isArray(data.threads) ? data.threads : []);
      setThreaded(data.threaded !== false);
      setTeam(Array.isArray(data.team) ? data.team : []);
      setMe(typeof data.me === 'string' ? data.me : '');
      setNow(Date.now());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load messages.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, POLL_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [load]);

  const replace = (thread: SupportThread) => {
    setThreads((current) => current.map((row) => (row.id === thread.id ? thread : row)));
    window.dispatchEvent(new Event('qhrt:support-changed'));
  };

  const select = async (thread: SupportThread) => {
    setSelectedId(thread.id);
    if (!threaded || !thread.needsReply) return;
    try {
      const res = await fetch(`/api/admin/support/${encodeURIComponent(thread.id)}`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.thread) replace({ ...data.thread, needsReply: false });
    } catch {
      // The list copy is enough to read and reply.
    }
  };

  const counts = useMemo(
    () => ({
      waiting: threads.filter((t) => t.status !== 'closed' && t.lastAuthor === 'member').length,
      mine: threads.filter((t) => t.status !== 'closed' && me && t.assignedTo === me).length,
      unassigned: threads.filter((t) => t.status !== 'closed' && !t.assignedTo).length,
      open: threads.filter((t) => t.status !== 'closed').length,
      closed: threads.filter((t) => t.status === 'closed').length,
      all: threads.length,
    }),
    [threads, me]
  );

  const longestWait = useMemo(() => {
    const times = threads.map((t) => t.waitingSince).filter((at): at is string => Boolean(at));
    return times.length > 0 ? times.reduce((a, b) => (a < b ? a : b)) : null;
  }, [threads]);

  const teamName = (id: string | null) => {
    if (!id) return null;
    if (id === me) return 'You';
    return team.find((person) => person.id === id)?.name ?? 'Another admin';
  };

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return threads.filter((thread) => {
      if (filter === 'waiting' && (thread.status === 'closed' || thread.lastAuthor !== 'member')) return false;
      if (filter === 'mine' && (thread.status === 'closed' || thread.assignedTo !== me)) return false;
      if (filter === 'unassigned' && (thread.status === 'closed' || thread.assignedTo)) return false;
      if (filter === 'open' && thread.status === 'closed') return false;
      if (filter === 'closed' && thread.status !== 'closed') return false;
      if (!needle) return true;
      const haystack = `${thread.name ?? ''} ${thread.email ?? ''} ${thread.entries.map((e) => e.body).join(' ')}`;
      return haystack.toLowerCase().includes(needle);
    });
  }, [filter, threads, query, me]);

  const selected = threads.find((thread) => thread.id === selectedId) ?? null;

  const sendReply = async (body: string) => {
    if (!selected) return;
    const data = await sendJson<{ thread: SupportThread | null }>(
      `/api/admin/support/${encodeURIComponent(selected.id)}`,
      'POST',
      { body }
    );
    if (data.thread) replace(data.thread);
  };

  const setStatus = async (status: 'closed' | 'open') => {
    if (!selected) return;
    try {
      await sendJson('/api/admin/support', 'PATCH', { id: selected.id, status });
      replace({ ...selected, status, needsReply: status === 'open' && selected.lastAuthor === 'member' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update.');
    }
  };

  const assign = async (assignedTo: string | null) => {
    if (!selected) return;
    const previous = selected.assignedTo;
    replace({ ...selected, assignedTo });
    try {
      await sendJson('/api/admin/support', 'PATCH', { id: selected.id, assignedTo });
    } catch (err) {
      replace({ ...selected, assignedTo: previous });
      setError(err instanceof Error ? err.message : 'Could not assign.');
    }
  };

  if (loading) {
    return (
      <AdminPage>
        <AdminTableSkeleton rows={5} toolbar />
      </AdminPage>
    );
  }

  return (
    <AdminPage>
      <div>
        <Typography type="h4" weight="normal">
          Messages
        </Typography>
        <Typography type="body-sm" color="muted">
          Conversations started from Help and Contact. Members get a notification and see your reply in their Inbox.
        </Typography>
        {longestWait ? (
          <p className="mt-2 text-sm">
            <span className={waitTone(longestWait, now)}>Longest wait {formatWaiting(longestWait, now)}</span>
            <span className="text-muted"> · {threads.filter((t) => t.waitingSince).length} waiting on the team</span>
          </p>
        ) : null}
      </div>

      {!threaded ? (
        <div className="rounded-2xl bg-warning/10 px-4 py-3 text-sm">
          <span className="font-medium">Single replies only.</span>{' '}
          <span className="text-muted">
            Run <code className="rounded bg-default/50 px-1">supabase/042_support_threads.sql</code> for back-and-forth
            conversations and read tracking.
          </span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterPills
          value={filter}
          onChange={setFilter}
          options={[
            { id: 'waiting', label: `Needs reply (${counts.waiting})` },
            { id: 'mine', label: `Mine (${counts.mine})` },
            { id: 'unassigned', label: `Unassigned (${counts.unassigned})` },
            { id: 'open', label: `Open (${counts.open})` },
            { id: 'closed', label: `Closed (${counts.closed})` },
            { id: 'all', label: `All (${counts.all})` },
          ]}
        />
        <SearchBox onSearch={setQuery} placeholder="Search messages" />
      </div>

      {error ? (
        <Typography type="body-sm" className="text-danger">
          {error}
        </Typography>
      ) : null}

      {threads.length === 0 ? (
        <EmptyState>No member messages yet. They appear here when someone writes from Help or Contact.</EmptyState>
      ) : (
        <div className="grid min-h-[32rem] grid-cols-1 gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
          <ul className="flex max-h-[40rem] flex-col gap-1.5 overflow-y-auto">
            {visible.length === 0 ? (
              <li className="rounded-xl bg-default/20 px-4 py-6 text-center text-sm text-muted">
                {filter === 'waiting' ? 'Nothing waiting on the team.' : 'No conversations match.'}
              </li>
            ) : null}
            {visible.map((thread) => {
              const active = thread.id === selectedId;
              return (
                <li key={thread.id}>
                  <button
                    type="button"
                    onClick={() => void select(thread)}
                    className={`flex w-full flex-col gap-1 rounded-xl px-3.5 py-3 text-left transition-colors ${
                      active ? 'bg-default/60' : 'bg-default/20 hover:bg-default/40'
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className={`truncate text-sm ${thread.needsReply ? 'font-semibold' : 'font-medium'}`}>
                        {thread.name || thread.email || 'Member'}
                      </span>
                      <span className="shrink-0 text-[11px] text-muted tabular-nums">
                        {formatChatTime(thread.lastActivityAt)}
                      </span>
                    </span>
                    <span className="truncate text-xs text-foreground/80">{threadTitle(thread)}</span>
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs text-muted">
                        {thread.lastAuthor === 'admin' ? 'You: ' : ''}
                        {thread.preview}
                      </span>
                      {thread.needsReply ? <span className="size-2 shrink-0 rounded-full bg-warning" /> : null}
                    </span>
                    {thread.waitingSince || thread.assignedTo ? (
                      <span className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate text-muted">{teamName(thread.assignedTo) ?? 'Unassigned'}</span>
                        {thread.waitingSince ? (
                          <span className={`shrink-0 tabular-nums ${waitTone(thread.waitingSince, now)}`}>
                            Waiting {formatWaiting(thread.waitingSince, now)}
                          </span>
                        ) : null}
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>

          <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-background p-5">
            {selected ? (
              <>
                <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {selected.userId ? (
                        <Link href={`/users/${selected.userId}`} className="text-sm font-medium hover:underline">
                          {selected.name || selected.email || 'Member'}
                        </Link>
                      ) : (
                        <span className="text-sm font-medium">{selected.name || selected.email || 'Member'}</span>
                      )}
                      {selected.name && selected.email ? (
                        <span className="text-xs text-muted">{selected.email}</span>
                      ) : null}
                      <Chip size="sm" variant="soft" color={statusChip(selected).color}>
                        {statusChip(selected).label}
                      </Chip>
                    </div>
                    <span className="text-xs text-muted tabular-nums">
                      Started {formatAdminDate(selected.createdAt)}
                      {selected.contextPath ? ` · from ${selected.contextPath}` : ''}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {selected.waitingSince ? (
                      <span className={`text-xs tabular-nums ${waitTone(selected.waitingSince, now)}`}>
                        Waiting {formatWaiting(selected.waitingSince, now)}
                      </span>
                    ) : null}
                    {threaded && team.length > 0 ? (
                      <label className="inline-flex items-center gap-1.5 rounded-full bg-default/30 py-1 pr-1 pl-3 text-xs text-muted">
                        Assigned to
                        <select
                          value={selected.assignedTo ?? ''}
                          onChange={(event) => void assign(event.target.value || null)}
                          className="rounded-full bg-transparent py-0.5 pr-1 text-xs text-foreground outline-none"
                        >
                          <option value="">Nobody</option>
                          {me ? <option value={me}>Me</option> : null}
                          {team
                            .filter((person) => person.id !== me)
                            .map((person) => (
                              <option key={person.id} value={person.id}>
                                {person.name}
                              </option>
                            ))}
                        </select>
                      </label>
                    ) : null}
                    <Button
                      size="sm"
                      variant="ghost"
                      onPress={() => void setStatus(selected.status === 'closed' ? 'open' : 'closed')}
                    >
                      {selected.status === 'closed' ? 'Reopen' : 'Close conversation'}
                    </Button>
                  </div>
                </header>
                <ChatThread
                  entries={selected.entries}
                  viewer="admin"
                  maxHeightClass="max-h-[28rem]"
                  placeholder={`Reply to ${selected.name || 'the member'}…`}
                  composerHint="Enter to send, Shift+Enter for a new line. The member is notified."
                  onSend={sendReply}
                  composerTools={(insert) => <SavedRepliesMenu memberName={selected.name} onInsert={insert} />}
                />
              </>
            ) : (
              <div className="grid flex-1 place-items-center text-sm text-muted">
                Choose a conversation to read and reply.
              </div>
            )}
          </section>
        </div>
      )}
    </AdminPage>
  );
}
