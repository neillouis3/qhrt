import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { logAdminAction, readAdmin } from '@/lib/adminAccess';
import { apiError, missingRelation, schemaMissingResponse } from '@/lib/apiError';
import {
  ANNOUNCEMENT_COLUMNS,
  announcementFromRow,
  FALLBACK_ANNOUNCEMENT,
  parseAnnouncementIcon,
  safeCtaHref,
} from '@/lib/announcements';
import { supabaseServer } from '@/lib/supabaseClient';

const SCHEMA_FILE = 'supabase/037_announcements.sql';

/** True when `icon` is missing because supabase/043_announcement_icon.sql has not run yet. */
function missingIconColumn(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (error.code === 'PGRST204' || error.code === '42703') && /\bicon\b/.test(error.message ?? '');
}

function withoutIcon<T extends Record<string, unknown>>(row: T): Omit<T, 'icon'> {
  const rest: Record<string, unknown> = { ...row };
  delete rest.icon;
  return rest as Omit<T, 'icon'>;
}

function isoOrNull(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

function rowFromBody(body: Record<string, unknown>) {
  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 140) : '';
  const text = typeof body.body === 'string' ? body.body.trim().slice(0, 400) : '';
  const ctaLabel = typeof body.ctaLabel === 'string' ? body.ctaLabel.trim().slice(0, 40) : '';
  const ctaHref = safeCtaHref(body.ctaHref);
  const tone = body.tone === 'success' || body.tone === 'warning' ? body.tone : 'info';
  const audience = body.audience === 'free' || body.audience === 'paid' ? body.audience : 'all';
  return {
    title,
    body: text,
    cta_label: ctaLabel && ctaHref ? ctaLabel : null,
    cta_href: ctaLabel && ctaHref ? ctaHref : null,
    tone,
    icon: parseAnnouncementIcon(body.icon),
    audience,
    starts_at: isoOrNull(body.startsAt),
    ends_at: isoOrNull(body.endsAt),
    active: body.active !== false,
    dismissible: body.dismissible !== false,
  };
}

export async function GET(request: NextRequest) {
  const admin = await readAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const { data, error } = await supabaseServer
    .from('announcements')
    .select(ANNOUNCEMENT_COLUMNS)
    .order('created_at', { ascending: false });
  if (error) {
    if (missingRelation(error)) {
      return NextResponse.json({ announcements: [FALLBACK_ANNOUNCEMENT], schemaMissing: true });
    }
    return apiError(error, '[api/admin/announcements] GET');
  }
  return NextResponse.json({ announcements: (data ?? []).map(announcementFromRow), schemaMissing: false });
}

export async function POST(request: NextRequest) {
  const admin = await readAdmin(request);
  if (admin instanceof NextResponse) return admin;

  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const row = rowFromBody(body);
    if (!row.title) return NextResponse.json({ error: 'Add a title.' }, { status: 400 });
    if (row.starts_at && row.ends_at && row.ends_at <= row.starts_at) {
      return NextResponse.json({ error: 'The end time must be after the start time.' }, { status: 400 });
    }

    const insert = (values: Record<string, unknown>) =>
      supabaseServer.from('announcements').insert(values).select(ANNOUNCEMENT_COLUMNS).single();
    let { data, error } = await insert({ ...row, created_by: admin.id });
    if (missingIconColumn(error)) ({ data, error } = await insert({ ...withoutIcon(row), created_by: admin.id }));
    if (error) {
      if (missingRelation(error)) return schemaMissingResponse('Announcements', SCHEMA_FILE);
      return apiError(error, '[api/admin/announcements] POST');
    }
    void logAdminAction(admin.id, 'announcement.create', `Created announcement “${row.title}”`);
    return NextResponse.json({ announcement: announcementFromRow(data) }, { status: 201 });
  } catch (err) {
    return apiError(err, '[api/admin/announcements] POST');
  }
}

export async function PATCH(request: NextRequest) {
  const admin = await readAdmin(request);
  if (admin instanceof NextResponse) return admin;

  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const id = typeof body.id === 'string' ? body.id : '';
    if (!id) return NextResponse.json({ error: 'Announcement ID is required.' }, { status: 400 });

    const patch: Record<string, unknown> =
      Object.keys(body).length === 2 && typeof body.active === 'boolean'
        ? { active: body.active }
        : rowFromBody(body);
    if ('title' in patch && !patch.title) return NextResponse.json({ error: 'Add a title.' }, { status: 400 });

    const update = (values: Record<string, unknown>) =>
      supabaseServer
        .from('announcements')
        .update({ ...values, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select(ANNOUNCEMENT_COLUMNS)
        .single();
    let { data, error } = await update(patch);
    if (missingIconColumn(error)) ({ data, error } = await update(withoutIcon(patch)));
    if (error) {
      if (missingRelation(error)) return schemaMissingResponse('Announcements', SCHEMA_FILE);
      return apiError(error, '[api/admin/announcements] PATCH');
    }
    const item = announcementFromRow(data);
    const summary =
      'title' in patch
        ? `Edited announcement “${item.title}”`
        : `${item.active ? 'Turned on' : 'Turned off'} announcement “${item.title}”`;
    void logAdminAction(admin.id, 'announcement.update', summary);
    return NextResponse.json({ announcement: item });
  } catch (err) {
    return apiError(err, '[api/admin/announcements] PATCH');
  }
}

export async function DELETE(request: NextRequest) {
  const admin = await readAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const id = request.nextUrl.searchParams.get('id') ?? '';
  if (!id) return NextResponse.json({ error: 'Announcement ID is required.' }, { status: 400 });

  const { data, error } = await supabaseServer.from('announcements').delete().eq('id', id).select('title').maybeSingle();
  if (error) {
    if (missingRelation(error)) return schemaMissingResponse('Announcements', SCHEMA_FILE);
    return apiError(error, '[api/admin/announcements] DELETE');
  }
  void logAdminAction(admin.id, 'announcement.delete', `Deleted announcement “${data?.title ?? id}”`);
  return NextResponse.json({ ok: true });
}
