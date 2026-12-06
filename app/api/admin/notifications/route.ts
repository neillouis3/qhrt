import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { logAdminAction, requireOwner } from '@/lib/adminAccess';
import { apiError, missingRelation, schemaMissingResponse } from '@/lib/apiError';
import { safeCtaHref } from '@/lib/announcements';
import { audienceLabel, memberIdsForAudience, MEMBER_AUDIENCES, type MemberAudience } from '@/lib/audience';
import { supabaseServer } from '@/lib/supabaseClient';

const SCHEMA_FILE = 'supabase/041_notifications.sql';

export interface AdminBroadcast {
  id: string;
  title: string;
  body: string;
  href: string | null;
  audience: MemberAudience;
  createdAt: string;
  recipients: number;
  reads: number;
}

function parseAudience(value: unknown): MemberAudience {
  return MEMBER_AUDIENCES.includes(value as MemberAudience) ? (value as MemberAudience) : 'all';
}

export async function GET(request: NextRequest) {
  const admin = await requireOwner(request);
  if (admin instanceof NextResponse) return admin;

  try {
    const estimate = request.nextUrl.searchParams.get('estimate');
    if (estimate) {
      const ids = await memberIdsForAudience(parseAudience(estimate));
      return NextResponse.json({ count: ids.length });
    }

    const list = (onlyBroadcasts: boolean) => {
      let query = supabaseServer.from('notifications').select('id, title, body, href, audience, created_at');
      if (onlyBroadcasts) query = query.eq('kind', 'broadcast');
      return query.order('created_at', { ascending: false }).limit(50);
    };
    let { data, error } = await list(true);
    if (error?.code === '42703') ({ data, error } = await list(false));
    if (error) {
      if (missingRelation(error)) return NextResponse.json({ broadcasts: [], schemaMissing: true });
      return apiError(error, '[api/admin/notifications] GET');
    }

    const ids = (data ?? []).map((row) => String(row.id));
    const stats = new Map<string, { recipients: number; reads: number }>();
    if (ids.length > 0) {
      const { data: rows } = await supabaseServer
        .from('notification_recipients')
        .select('notification_id, read_at')
        .in('notification_id', ids);
      for (const row of rows ?? []) {
        const key = String(row.notification_id);
        const entry = stats.get(key) ?? { recipients: 0, reads: 0 };
        entry.recipients += 1;
        if (row.read_at) entry.reads += 1;
        stats.set(key, entry);
      }
    }

    const broadcasts: AdminBroadcast[] = (data ?? []).map((row) => ({
      id: String(row.id),
      title: String(row.title ?? ''),
      body: String(row.body ?? ''),
      href: typeof row.href === 'string' ? row.href : null,
      audience: parseAudience(row.audience),
      createdAt: String(row.created_at),
      recipients: stats.get(String(row.id))?.recipients ?? 0,
      reads: stats.get(String(row.id))?.reads ?? 0,
    }));
    return NextResponse.json({ broadcasts, schemaMissing: false });
  } catch (err) {
    return apiError(err, '[api/admin/notifications] GET');
  }
}

export async function POST(request: NextRequest) {
  const admin = await requireOwner(request);
  if (admin instanceof NextResponse) return admin;

  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
    const text = typeof body.body === 'string' ? body.body.trim().slice(0, 1000) : '';
    const href = safeCtaHref(body.href);
    const audience = parseAudience(body.audience);
    if (!title) return NextResponse.json({ error: 'Add a title.' }, { status: 400 });

    const recipients = await memberIdsForAudience(audience);
    if (recipients.length === 0) {
      return NextResponse.json({ error: 'No members match that audience.' }, { status: 400 });
    }

    const { data, error } = await supabaseServer
      .from('notifications')
      .insert({ title, body: text, href, audience, created_by: admin.id })
      .select('id, title, body, href, audience, created_at')
      .single();
    if (error) {
      if (missingRelation(error)) return schemaMissingResponse('Notifications', SCHEMA_FILE);
      return apiError(error, '[api/admin/notifications] POST');
    }

    for (let i = 0; i < recipients.length; i += 500) {
      const chunk = recipients.slice(i, i + 500).map((userId) => ({ notification_id: data.id, user_id: userId }));
      const { error: fanoutError } = await supabaseServer.from('notification_recipients').insert(chunk);
      if (fanoutError) return apiError(fanoutError, '[api/admin/notifications] POST fan-out');
    }

    void logAdminAction(
      admin.id,
      'broadcast.send',
      `Sent “${title}” to ${recipients.length} ${audienceLabel(audience).toLowerCase()}`
    );

    const broadcast: AdminBroadcast = {
      id: String(data.id),
      title,
      body: text,
      href,
      audience,
      createdAt: String(data.created_at),
      recipients: recipients.length,
      reads: 0,
    };
    return NextResponse.json({ broadcast }, { status: 201 });
  } catch (err) {
    return apiError(err, '[api/admin/notifications] POST');
  }
}

export async function DELETE(request: NextRequest) {
  const admin = await requireOwner(request);
  if (admin instanceof NextResponse) return admin;

  const id = request.nextUrl.searchParams.get('id') ?? '';
  if (!id) return NextResponse.json({ error: 'ID is required.' }, { status: 400 });
  const { data, error } = await supabaseServer.from('notifications').delete().eq('id', id).select('title').maybeSingle();
  if (error) return apiError(error, '[api/admin/notifications] DELETE');
  void logAdminAction(admin.id, 'broadcast.delete', `Withdrew broadcast “${data?.title ?? id}”`);
  return NextResponse.json({ ok: true });
}
