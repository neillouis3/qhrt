import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { logAdminAction, requireOwner } from '@/lib/adminAccess';
import { apiError, missingRelation, schemaMissingResponse } from '@/lib/apiError';
import { SITE_CONTENT_KEY, sanitizeOverrides } from '@/lib/siteContent';
import { supabaseServer } from '@/lib/supabaseClient';

export async function GET(request: NextRequest) {
  const admin = await requireOwner(request);
  if (admin instanceof NextResponse) return admin;

  const { data, error } = await supabaseServer
    .from('app_settings')
    .select('value, updated_at')
    .eq('key', SITE_CONTENT_KEY)
    .maybeSingle();
  if (error) {
    if (missingRelation(error)) return NextResponse.json({ overrides: {}, schemaMissing: true, updatedAt: null });
    return apiError(error, '[api/admin/site-content] GET');
  }
  return NextResponse.json({
    overrides: sanitizeOverrides(data?.value),
    schemaMissing: false,
    updatedAt: data?.updated_at ?? null,
  });
}

export async function PUT(request: NextRequest) {
  const admin = await requireOwner(request);
  if (admin instanceof NextResponse) return admin;

  try {
    const body = (await request.json().catch(() => ({}))) as { overrides?: unknown };
    const overrides = sanitizeOverrides(body.overrides);
    const now = new Date().toISOString();

    const { error } = await supabaseServer
      .from('app_settings')
      .upsert({ key: SITE_CONTENT_KEY, value: overrides, updated_by: admin.id, updated_at: now }, { onConflict: 'key' });
    if (error) {
      if (missingRelation(error)) return schemaMissingResponse('Site content', 'supabase/038_app_settings.sql');
      return apiError(error, '[api/admin/site-content] PUT');
    }

    const count = Object.keys(overrides).length;
    void logAdminAction(
      admin.id,
      'site.update',
      count === 0 ? 'Site content: all text back to the defaults.' : `Site content: ${count} edited field${count === 1 ? '' : 's'}.`
    );
    return NextResponse.json({ overrides, updatedAt: now });
  } catch (err) {
    return apiError(err, '[api/admin/site-content] PUT');
  }
}
