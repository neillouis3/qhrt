import { missingRelation } from '@/lib/apiError';
import { supabaseServer } from '@/lib/supabaseClient';
import type { SupportAuthor, SupportEntry, SupportStatus, SupportThread } from '@/lib/supportShared';

export * from '@/lib/supportShared';

const THREAD_COLUMNS =
  'id, user_id, name, email, context_path, message, status, admin_reply, replied_at, created_at, last_activity_at, member_read_at, admin_read_at';
const LEGACY_COLUMNS = 'id, user_id, name, email, context_path, message, status, admin_reply, replied_at, created_at';

type Row = Record<string, unknown>;
type ReplyRow = { id: string; message_id: string; author_role: string; body: string; created_at: string };

function missingColumn(error: { code?: string } | null): boolean {
  return error?.code === '42703' || error?.code === 'PGRST204';
}

function str(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function statusOf(value: unknown): SupportStatus {
  return value === 'replied' || value === 'closed' ? value : 'open';
}

function buildThread(row: Row, replies: ReplyRow[] | null): SupportThread {
  const createdAt = String(row.created_at);
  const entries: SupportEntry[] = [
    { id: `${row.id}-0`, author: 'member', body: String(row.message ?? ''), createdAt },
  ];
  if (replies) {
    for (const reply of replies) {
      entries.push({
        id: reply.id,
        author: reply.author_role === 'admin' ? 'admin' : 'member',
        body: reply.body,
        createdAt: reply.created_at,
      });
    }
  } else if (str(row.admin_reply)) {
    entries.push({
      id: `${row.id}-reply`,
      author: 'admin',
      body: String(row.admin_reply),
      createdAt: str(row.replied_at) ?? createdAt,
    });
  }

  const last = entries[entries.length - 1]!;
  const lastAdmin = [...entries].reverse().find((entry) => entry.author === 'admin');
  const lastMember = [...entries].reverse().find((entry) => entry.author === 'member')!;
  const memberReadAt = str(row.member_read_at);
  const adminReadAt = str(row.admin_read_at);
  const status = statusOf(row.status);
  const lastAdminIndex = entries.map((entry) => entry.author).lastIndexOf('admin');
  const unanswered = entries.slice(lastAdminIndex + 1).filter((entry) => entry.author === 'member');
  const waitingSince = status !== 'closed' && last.author === 'member' ? (unanswered[0]?.createdAt ?? null) : null;

  return {
    id: String(row.id),
    userId: str(row.user_id),
    name: str(row.name),
    email: str(row.email),
    contextPath: str(row.context_path),
    status,
    createdAt,
    lastActivityAt: str(row.last_activity_at) ?? last.createdAt,
    lastAuthor: last.author,
    preview: last.body.slice(0, 160),
    unreadForMember: Boolean(lastAdmin && (!memberReadAt || lastAdmin.createdAt > memberReadAt) && replies !== null),
    needsReply:
      status !== 'closed' &&
      last.author === 'member' &&
      (!adminReadAt || lastMember.createdAt > adminReadAt || replies === null),
    waitingSince,
    assignedTo: str(row.assigned_to),
    entries,
  };
}

export type ThreadQuery = { userId?: string; id?: string; limit?: number };

/**
 * Loads threads with every entry. `threaded` is false until 042 runs, in which
 * case each thread has at most one admin reply and read state is not tracked.
 */
export async function loadThreads(query: ThreadQuery): Promise<{ threads: SupportThread[]; threaded: boolean; missing: boolean }> {
  const run = (columns: string, orderBy: string) => {
    let q = supabaseServer.from('support_messages').select(columns).order(orderBy, { ascending: false });
    if (query.userId) q = q.eq('user_id', query.userId);
    if (query.id) q = q.eq('id', query.id);
    return q.limit(query.limit ?? 200);
  };

  let threaded = true;
  let result = await run(`${THREAD_COLUMNS}, assigned_to`, 'last_activity_at');
  if (result.error && missingColumn(result.error)) {
    result = await run(THREAD_COLUMNS, 'last_activity_at');
  }
  if (result.error && missingColumn(result.error)) {
    threaded = false;
    result = await run(LEGACY_COLUMNS, 'created_at');
  }
  if (result.error) {
    if (missingRelation(result.error)) return { threads: [], threaded: false, missing: true };
    throw result.error;
  }
  const rows = (result.data ?? []) as unknown as Row[];

  let replyMap: Map<string, ReplyRow[]> | null = null;
  if (threaded && rows.length > 0) {
    const { data, error } = await supabaseServer
      .from('support_replies')
      .select('id, message_id, author_role, body, created_at')
      .in(
        'message_id',
        rows.map((row) => String(row.id))
      )
      .order('created_at', { ascending: true });
    if (error) {
      if (!missingRelation(error)) throw error;
      threaded = false;
    } else {
      replyMap = new Map();
      for (const reply of (data ?? []) as ReplyRow[]) {
        const list = replyMap.get(reply.message_id) ?? [];
        list.push(reply);
        replyMap.set(reply.message_id, list);
      }
    }
  }

  const threads = rows
    .map((row) => buildThread(row, replyMap ? (replyMap.get(String(row.id)) ?? []) : null))
    .sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
  return { threads, threaded, missing: false };
}

export async function loadThread(id: string): Promise<{ thread: SupportThread | null; threaded: boolean }> {
  const { threads, threaded } = await loadThreads({ id, limit: 1 });
  return { thread: threads[0] ?? null, threaded };
}

export async function markThreadRead(id: string, who: SupportAuthor): Promise<void> {
  const column = who === 'member' ? 'member_read_at' : 'admin_read_at';
  const { error } = await supabaseServer
    .from('support_messages')
    .update({ [column]: new Date().toISOString() })
    .eq('id', id);
  if (error && !missingColumn(error) && !missingRelation(error)) {
    console.error('[support] mark read:', error.message);
  }
}

export function threadInboxHref(threadId: string): string {
  return `/profile?tab=inbox&thread=${threadId}`;
}

/** Clears the bell entries that pointed at this conversation. */
export async function markThreadNotificationsRead(userId: string, threadId: string): Promise<void> {
  const { data, error } = await supabaseServer
    .from('notifications')
    .select('id')
    .eq('href', threadInboxHref(threadId));
  if (error || !data?.length) return;
  await supabaseServer
    .from('notification_recipients')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', userId)
    .is('read_at', null)
    .in(
      'notification_id',
      data.map((row) => String(row.id))
    );
}

/** Adds a reply. Returns false when 042 has not run, so callers can fall back. */
export async function addReply(input: {
  threadId: string;
  authorId: string;
  author: SupportAuthor;
  body: string;
}): Promise<boolean> {
  const now = new Date().toISOString();
  const { error } = await supabaseServer.from('support_replies').insert({
    message_id: input.threadId,
    author_id: input.authorId,
    author_role: input.author,
    body: input.body,
    created_at: now,
  });
  if (error) {
    if (missingRelation(error)) return false;
    throw error;
  }

  const patch: Record<string, unknown> = {
    last_activity_at: now,
    status: input.author === 'admin' ? 'replied' : 'open',
    ...(input.author === 'admin'
      ? { admin_reply: input.body, replied_at: now, replied_by: input.authorId, admin_read_at: now }
      : { member_read_at: now }),
  };
  const { error: updateError } = await supabaseServer.from('support_messages').update(patch).eq('id', input.threadId);
  if (updateError) throw updateError;
  return true;
}

/** Puts a support reply in the member's bell and inbox. Skipped until 041 and 042 run. */
export async function notifyMemberOfReply(userId: string, threadId: string, preview: string): Promise<void> {
  const { data, error } = await supabaseServer
    .from('notifications')
    .insert({
      title: 'The QHRT team replied',
      body: preview.slice(0, 200),
      href: threadInboxHref(threadId),
      audience: 'all',
      kind: 'support',
    })
    .select('id')
    .single();

  if (error) {
    if (!missingRelation(error) && !missingColumn(error)) console.error('[support] notify:', error.message);
    return;
  }

  const { error: recipientError } = await supabaseServer
    .from('notification_recipients')
    .insert({ notification_id: data.id, user_id: userId });
  if (recipientError) console.error('[support] notify recipient:', recipientError.message);
}
