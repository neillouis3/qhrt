import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { logAdminAction, requireOwner } from '@/lib/adminAccess';
import { apiError, missingRelation, schemaMissingResponse } from '@/lib/apiError';
import { csvResponse, toCsv } from '@/lib/csv';
import { supabaseServer } from '@/lib/supabaseClient';

const DAY_MS = 24 * 60 * 60 * 1000;

/** `?days=30` (default 90, max 365). */
export async function GET(request: NextRequest) {
  const actor = await requireOwner(request);
  if (actor instanceof NextResponse) return actor;

  try {
    const days = Math.min(Math.max(Number(request.nextUrl.searchParams.get('days')) || 90, 1), 365);
    const since = new Date(Date.now() - days * DAY_MS).toISOString();

    const [{ data, error }, { data: authData }] = await Promise.all([
      supabaseServer
        .from('admin_activity')
        .select('id, actor_id, action, summary, created_at')
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(5000),
      supabaseServer.auth.admin.listUsers({ perPage: 1000 }),
    ]);
    if (error) {
      if (missingRelation(error)) return schemaMissingResponse('Admin activity', 'supabase/033_admin_tiers.sql');
      return apiError(error, '[api/admin/export/activity] GET');
    }

    const emails = new Map((authData?.users ?? []).map((user) => [user.id, user.email ?? '']));
    const rows = (data ?? []).map((row) => [
      row.created_at,
      emails.get(String(row.actor_id)) ?? String(row.actor_id),
      row.action,
      row.summary,
    ]);

    void logAdminAction(actor.id, 'export.csv', `Exported ${rows.length} activity rows (last ${days} days)`);
    return csvResponse('qhrt-admin-activity', toCsv(['at', 'admin', 'action', 'summary'], rows));
  } catch (err) {
    return apiError(err, '[api/admin/export/activity] GET');
  }
}
