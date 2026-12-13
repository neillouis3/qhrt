import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { logAdminAction, requireOwner } from '@/lib/adminAccess';
import { apiError, missingRelation, schemaMissingResponse } from '@/lib/apiError';
import {
  clearAppSettingsCache,
  DEFAULT_APP_SETTINGS,
  FEATURE_KEYS,
  FEATURE_LABELS,
  settingsFromRows,
  type AppSettings,
} from '@/lib/appSettings';
import { supabaseServer } from '@/lib/supabaseClient';

export async function GET(request: NextRequest) {
  const admin = await requireOwner(request);
  if (admin instanceof NextResponse) return admin;

  // Only the platform switches: the table also holds site wording and preview drafts.
  const { data, error } = await supabaseServer
    .from('app_settings')
    .select('key, value, updated_at')
    .in('key', ['maintenance', 'signups_enabled', 'features', 'support_enabled']);
  if (error) {
    if (missingRelation(error)) {
      return NextResponse.json({ settings: DEFAULT_APP_SETTINGS, schemaMissing: true, updatedAt: null });
    }
    return apiError(error, '[api/admin/settings-platform] GET');
  }
  const updatedAt =
    (data ?? [])
      .map((row) => String(row.updated_at ?? ''))
      .sort()
      .pop() || null;
  return NextResponse.json({ settings: settingsFromRows(data ?? []), schemaMissing: false, updatedAt });
}

export async function PATCH(request: NextRequest) {
  const admin = await requireOwner(request);
  if (admin instanceof NextResponse) return admin;

  try {
    const body = (await request.json().catch(() => ({}))) as Partial<AppSettings>;
    const now = new Date().toISOString();
    const rows: { key: string; value: unknown; updated_by: string; updated_at: string }[] = [];
    const changes: string[] = [];

    if (body.maintenance && typeof body.maintenance === 'object') {
      const enabled = body.maintenance.enabled === true;
      const message = typeof body.maintenance.message === 'string' ? body.maintenance.message.slice(0, 400) : '';
      rows.push({ key: 'maintenance', value: { enabled, message }, updated_by: admin.id, updated_at: now });
      changes.push(`maintenance ${enabled ? 'on' : 'off'}`);
    }
    if (typeof body.signupsEnabled === 'boolean') {
      rows.push({ key: 'signups_enabled', value: body.signupsEnabled, updated_by: admin.id, updated_at: now });
      changes.push(`sign-ups ${body.signupsEnabled ? 'open' : 'closed'}`);
    }
    if (body.features && typeof body.features === 'object') {
      const features = Object.fromEntries(
        FEATURE_KEYS.map((key) => [key, (body.features as Record<string, unknown>)[key] !== false])
      );
      rows.push({ key: 'features', value: features, updated_by: admin.id, updated_at: now });
      const off = FEATURE_KEYS.filter((key) => !features[key]).map((key) => FEATURE_LABELS[key].label);
      changes.push(off.length ? `features off: ${off.join(', ')}` : 'all features on');
    }
    if (typeof body.supportEnabled === 'boolean') {
      rows.push({ key: 'support_enabled', value: body.supportEnabled, updated_by: admin.id, updated_at: now });
      changes.push(`Help panel ${body.supportEnabled ? 'on' : 'off'}`);
    }

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Nothing to save.' }, { status: 400 });
    }

    const { error } = await supabaseServer.from('app_settings').upsert(rows, { onConflict: 'key' });
    if (error) {
      if (missingRelation(error)) return schemaMissingResponse('Platform settings', 'supabase/038_app_settings.sql');
      return apiError(error, '[api/admin/settings-platform] PATCH');
    }

    clearAppSettingsCache();
    void logAdminAction(admin.id, 'platform.update', `Platform settings: ${changes.join('; ')}`);

    const { data } = await supabaseServer.from('app_settings').select('key, value');
    return NextResponse.json({ settings: settingsFromRows(data ?? []), updatedAt: now });
  } catch (err) {
    return apiError(err, '[api/admin/settings-platform] PATCH');
  }
}
