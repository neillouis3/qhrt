import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/adminAuth';
import { apiError, missingRelation } from '@/lib/apiError';
import { supabaseServer } from '@/lib/supabaseClient';

export interface MemberNotification {
  id: string;
  title: string;
  body: string;
  href: string | null;
  createdAt: string;
  readAt: string | null;
  /** Support replies also show as a thread in the Inbox. */
  kind: 'broadcast' | 'support';
}

const NO_STORE = { 'cache-control': 'private, no-store' };

export async function GET(request: NextRequest) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data, error } = await supabaseServer
    .from('notification_recipients')
    .select('read_at, created_at, notifications ( id, title, body, href, created_at )')
    .eq('user_id', userResult.user.id)
    .order('created_at', { ascending: false })
    .limit(30);

  if (error) {
    if (missingRelation(error)) return NextResponse.json({ notifications: [], unread: 0 }, { headers: NO_STORE });
    return apiError(error, '[api/user/notifications] GET');
  }

  const notifications: MemberNotification[] = [];
  for (const row of data ?? []) {
    const raw = row.notifications as unknown;
    const note = (Array.isArray(raw) ? raw[0] : raw) as Record<string, unknown> | null;
    if (!note) continue;
    notifications.push({
      id: String(note.id),
      title: String(note.title ?? ''),
      body: String(note.body ?? ''),
      href: typeof note.href === 'string' ? note.href : null,
      createdAt: String(note.created_at ?? row.created_at),
      readAt: typeof row.read_at === 'string' ? row.read_at : null,
      kind: typeof note.href === 'string' && note.href.startsWith('/profile?tab=inbox&thread=') ? 'support' : 'broadcast',
    });
  }
  const unread = notifications.filter((item) => !item.readAt).length;
  return NextResponse.json({ notifications, unread }, { headers: NO_STORE });
}

/** Body: `{ ids: string[] }` to mark some read, or `{ all: true }`. */
export async function POST(request: NextRequest) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as { ids?: unknown; all?: unknown };
  const ids = Array.isArray(body.ids) ? body.ids.filter((id): id is string => typeof id === 'string').slice(0, 100) : [];
  if (!body.all && ids.length === 0) return NextResponse.json({ ok: true });

  let query = supabaseServer
    .from('notification_recipients')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', userResult.user.id)
    .is('read_at', null);
  if (!body.all) query = query.in('notification_id', ids);

  const { error } = await query;
  if (error && !missingRelation(error)) return apiError(error, '[api/user/notifications] POST');
  return NextResponse.json({ ok: true });
}
