import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { readAdmin } from '@/lib/adminAccess';
import {
  createRequestClient,
  hasSupabaseAuthCookie,
} from '@/lib/supabaseClient';
import { checkCsrfOrigin } from '@/lib/csrf';

const MUTATING_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

/**
 * Apply the CSRF origin check for mutating requests. Returns a 403 NextResponse
 * when the Origin/Referer is cross-origin, or null when the check passes.
 * No-op for non-mutating methods (safe to call uniformly).
 */
function enforceCsrf(request: NextRequest): null | NextResponse {
  if (!MUTATING_METHODS.has(request.method.toUpperCase())) return null;
  return checkCsrfOrigin(request);
}

/**
 * Verify the caller is an authenticated admin.
 * Returns a NextResponse (401/403) on failure, or null on success.
 *
 * Also enforces the CSRF origin check for mutating requests (defense-in-depth on
 * top of SameSite=Lax cookies), so every admin mutating route inherits it here.
 */
export async function requireAdmin(request: NextRequest): Promise<null | NextResponse> {
  const actor = await readAdmin(request);
  return actor instanceof NextResponse ? actor : null;
}

/**
 * Verify the caller is an authenticated user (any role).
 * Returns a NextResponse (401) on failure, or the user object on success.
 */
export async function requireUser(
  request: NextRequest
): Promise<
  | null
  | {
      user: {
        id: string;
        email?: string;
        user_metadata?: Record<string, unknown>;
        created_at?: string;
        last_sign_in_at?: string;
      };
    }
  | NextResponse
> {
  const csrf = enforceCsrf(request);
  if (csrf) return csrf;

  if (!hasSupabaseAuthCookie(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createRequestClient(request);
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  return {
    user: {
      id: user.id,
      email: user.email,
      user_metadata: user.user_metadata,
      created_at: user.created_at,
      last_sign_in_at: user.last_sign_in_at,
    },
  };
}
