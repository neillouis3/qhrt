import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { logAdminAction, requireOwner } from '@/lib/adminAccess';
import { apiError } from '@/lib/apiError';
import { csvResponse, toCsv } from '@/lib/csv';
import { supabaseServer } from '@/lib/supabaseClient';
import { fullNameFromUser } from '@/lib/userName';

export async function GET(request: NextRequest) {
  const actor = await requireOwner(request);
  if (actor instanceof NextResponse) return actor;

  try {
    const [{ data: authData }, { data: roles }, { data: progress }, entitlements] = await Promise.all([
      supabaseServer.auth.admin.listUsers({ perPage: 1000 }),
      supabaseServer.from('user_roles').select('user_id, role'),
      supabaseServer
        .from('user_progress')
        .select('user_id, intake_completed, intake_date, sessions_completed, last_session_date'),
      supabaseServer.from('billing_entitlements').select('user_id, offer_key, expires_at'),
    ]);

    const roleBy = new Map((roles ?? []).map((row) => [String(row.user_id), String(row.role)]));
    const progressBy = new Map((progress ?? []).map((row) => [String(row.user_id), row]));
    const now = Date.now();
    const accessBy = new Map<string, string[]>();
    for (const row of entitlements.data ?? []) {
      if (row.expires_at && Date.parse(row.expires_at) <= now) continue;
      const list = accessBy.get(String(row.user_id)) ?? [];
      list.push(String(row.offer_key));
      accessBy.set(String(row.user_id), list);
    }

    const rows = (authData?.users ?? []).map((user) => {
      const p = progressBy.get(user.id);
      const lastActive = [user.last_sign_in_at, p?.last_session_date]
        .filter((value): value is string => typeof value === 'string' && value.length > 0)
        .sort()
        .pop();
      return [
        user.id,
        user.email ?? '',
        fullNameFromUser(user, ''),
        roleBy.get(user.id) ?? 'user',
        user.created_at,
        p?.intake_completed ? 'yes' : 'no',
        p?.intake_date ?? '',
        p?.sessions_completed ?? 0,
        (accessBy.get(user.id) ?? []).join(' '),
        lastActive ?? '',
      ];
    });

    void logAdminAction(actor.id, 'export.csv', `Exported ${rows.length} user rows`);
    return csvResponse(
      'qhrt-users',
      toCsv(
        ['id', 'email', 'name', 'role', 'joined_at', 'intake_done', 'intake_date', 'sessions', 'access', 'last_active'],
        rows
      )
    );
  } catch (err) {
    return apiError(err, '[api/admin/export/users] GET');
  }
}
