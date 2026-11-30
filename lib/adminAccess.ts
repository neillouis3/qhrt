import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { checkCsrfOrigin } from '@/lib/csrf';
import {
  createRequestClient,
  hasSupabaseAuthCookie,
  supabaseServer,
} from '@/lib/supabaseClient';

const MUTATING_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

/** Main admin. Can appoint admins and read the activity log. */
export const ADMIN_TIER_OWNER = 0;
/** Works on content. Cannot appoint admins or open the user list. */
export const ADMIN_TIER_CONTENT = 1;

export type AdminTier = typeof ADMIN_TIER_OWNER | typeof ADMIN_TIER_CONTENT;

export type AdminActor = {
  id: string;
  tier: AdminTier;
};

function denied(status: 401 | 403, error: string) {
  return NextResponse.json({ error }, { status });
}

function tierFromRow(role: string | null, adminTier: number | null, columnMissing: boolean): AdminTier | null {
  if (role !== 'admin') return null;
  if (columnMissing || adminTier == null || adminTier === ADMIN_TIER_OWNER) return ADMIN_TIER_OWNER;
  return ADMIN_TIER_CONTENT;
}

/** Signed-in admin, or a 401/403 response. */
export async function readAdmin(request: NextRequest): Promise<AdminActor | NextResponse> {
  if (MUTATING_METHODS.has(request.method.toUpperCase())) {
    const csrf = checkCsrfOrigin(request);
    if (csrf) return csrf;
  }

  if (!hasSupabaseAuthCookie(request)) return denied(401, 'Unauthorized');

  const supabase = createRequestClient(request);
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return denied(401, 'Unauthorized');

  const { data, error: roleError } = await supabaseServer
    .from('user_roles')
    .select('role, admin_tier')
    .eq('user_id', user.id)
    .maybeSingle();

  if (roleError && roleError.code === '42703') {
    const fallback = await supabaseServer.from('user_roles').select('role').eq('user_id', user.id).maybeSingle();
    const tier = tierFromRow(fallback.data?.role ?? null, null, true);
    if (tier == null) return denied(403, 'Forbidden — admin access required');
    return { id: user.id, tier };
  }

  if (roleError || !data) return denied(403, 'Forbidden — admin access required');
  const tier = tierFromRow(data.role, data.admin_tier ?? null, false);
  if (tier == null) return denied(403, 'Forbidden — admin access required');
  return { id: user.id, tier };
}

export async function requireOwner(request: NextRequest): Promise<AdminActor | NextResponse> {
  const actor = await readAdmin(request);
  if (actor instanceof NextResponse) return actor;
  if (actor.tier !== ADMIN_TIER_OWNER) {
    return denied(403, 'Only the main admin can do that.');
  }
  return actor;
}

export async function logAdminAction(actorId: string, action: string, summary: string): Promise<void> {
  const { error } = await supabaseServer.from('admin_activity').insert({
    actor_id: actorId,
    action,
    summary: summary.slice(0, 280),
  });
  if (error && error.code !== 'PGRST205' && error.code !== '42P01') {
    console.error('[admin-activity]', error.message);
  }
}
