import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireOwner } from '@/lib/adminAccess';
import { apiError, missingRelation, schemaMissingResponse } from '@/lib/apiError';
import { sanitizeOverrides } from '@/lib/siteContentSchema';
import { createPreviewToken, PREVIEW_COOKIE, PREVIEW_MAX_AGE_S, previewKey } from '@/lib/sitePreview';
import { supabaseServer } from '@/lib/supabaseClient';

/** Stores the editor's unsaved wording for this admin and lets their preview frame show it. */
export async function PUT(request: NextRequest) {
  const admin = await requireOwner(request);
  if (admin instanceof NextResponse) return admin;

  try {
    const body = (await request.json().catch(() => ({}))) as { overrides?: unknown };
    const overrides = sanitizeOverrides(body.overrides);
    const token = createPreviewToken(admin.id);
    if (!token) {
      return NextResponse.json({ error: 'Preview needs a signing secret in the server settings.' }, { status: 503 });
    }

    const { error } = await supabaseServer.from('app_settings').upsert(
      { key: previewKey(admin.id), value: overrides, updated_by: admin.id, updated_at: new Date().toISOString() },
      { onConflict: 'key' }
    );
    if (error) {
      if (missingRelation(error)) return schemaMissingResponse('Site content', 'supabase/038_app_settings.sql');
      return apiError(error, '[api/admin/site-content/preview] PUT');
    }

    const response = NextResponse.json({ ok: true });
    response.cookies.set(PREVIEW_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: PREVIEW_MAX_AGE_S,
      secure: request.nextUrl.protocol === 'https:',
    });
    return response;
  } catch (err) {
    return apiError(err, '[api/admin/site-content/preview] PUT');
  }
}
