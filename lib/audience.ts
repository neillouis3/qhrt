import type { NextRequest } from 'next/server';
import { cookiesFromRequest, entitledOfferKeys } from '@/lib/billing/access';
import { supabaseServer } from '@/lib/supabaseClient';

export type MemberAudience = 'all' | 'free' | 'paid' | 'inactive_30d';

export const MEMBER_AUDIENCES: MemberAudience[] = ['all', 'free', 'paid', 'inactive_30d'];

export function audienceLabel(audience: MemberAudience): string {
  if (audience === 'free') return 'Free members';
  if (audience === 'paid') return 'Paying members';
  if (audience === 'inactive_30d') return 'Inactive 30+ days';
  return 'Everyone';
}

/** True when the member has bought or been granted anything beyond the included tier. */
export async function memberIsPaid(userId: string, request?: NextRequest): Promise<boolean> {
  const keys = await entitledOfferKeys(userId, request ? cookiesFromRequest(request) : undefined);
  return [...keys].some((key) => key !== 'included');
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Member (non-admin) ids that match an audience right now. */
export async function memberIdsForAudience(audience: MemberAudience): Promise<string[]> {
  const [{ data: roles }, { data: authData }] = await Promise.all([
    supabaseServer.from('user_roles').select('user_id, role'),
    supabaseServer.auth.admin.listUsers({ perPage: 1000 }),
  ]);
  const admins = new Set((roles ?? []).filter((row) => row.role === 'admin').map((row) => String(row.user_id)));
  const users = (authData?.users ?? []).filter((user) => !admins.has(user.id));
  if (audience === 'all') return users.map((user) => user.id);

  if (audience === 'inactive_30d') {
    const { data: progress } = await supabaseServer.from('user_progress').select('user_id, last_session_date');
    const lastSession = new Map(
      (progress ?? []).map((row) => [String(row.user_id), row.last_session_date ? Date.parse(row.last_session_date) : 0])
    );
    const cutoff = Date.now() - 30 * DAY_MS;
    return users
      .filter((user) => {
        const signIn = user.last_sign_in_at ? Date.parse(user.last_sign_in_at) : 0;
        const latest = Math.max(signIn, lastSession.get(user.id) ?? 0, Date.parse(user.created_at) || 0);
        return latest < cutoff;
      })
      .map((user) => user.id);
  }

  const { data: entitlements } = await supabaseServer
    .from('billing_entitlements')
    .select('user_id, offer_key, expires_at');
  const now = Date.now();
  const paid = new Set(
    (entitlements ?? [])
      .filter((row) => row.offer_key !== 'included' && (!row.expires_at || Date.parse(row.expires_at) > now))
      .map((row) => String(row.user_id))
  );
  for (const user of users) {
    const access = user.user_metadata?.program_access;
    if (access === true || access === 'grant') paid.add(user.id);
  }
  return users.filter((user) => (audience === 'paid' ? paid.has(user.id) : !paid.has(user.id))).map((user) => user.id);
}
