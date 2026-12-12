import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { createRequestClient, fetchWithoutOpaqueBearer, supabaseServer } from '@/lib/supabaseClient';
import { requireUser } from '@/lib/adminAuth';
import { apiError } from '@/lib/apiError';
import {
  deviceNameFromUserAgent,
  formatLastActive,
  locationFromRequest,
  sessionIdFromAccessToken,
  type AuthDevice,
} from '@/lib/authDevices';

type RawSession = {
  id?: string;
  created_at?: string;
  updated_at?: string;
  refreshed_at?: string;
  user_agent?: string;
  ip?: string;
};

function secretKey() {
  return process.env.SUPABASE_SECRET_KEY ?? '';
}

function supabaseUrl() {
  return process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
}

async function goTrueAdmin(path: string, init?: RequestInit) {
  const url = supabaseUrl();
  const key = secretKey();
  if (!url || !key) return null;
  const headers = new Headers(init?.headers);
  headers.set('apikey', key);
  headers.set('Authorization', `Bearer ${key}`);
  return fetchWithoutOpaqueBearer(key)(`${url}/auth/v1${path}`, { ...init, headers });
}

async function listRawSessions(userId: string): Promise<RawSession[]> {
  const admin = supabaseServer.auth.admin as {
    listUserSessions?: (id: string) => Promise<{ data: unknown; error: { message?: string } | null }>;
  };
  if (typeof admin.listUserSessions === 'function') {
    const { data, error } = await admin.listUserSessions(userId);
    if (!error && data) {
      if (Array.isArray(data)) return data as RawSession[];
      if (typeof data === 'object' && data && Array.isArray((data as { sessions?: unknown }).sessions)) {
        return (data as { sessions: RawSession[] }).sessions;
      }
    }
  }

  const res = await goTrueAdmin(`/admin/users/${encodeURIComponent(userId)}/sessions`);
  if (!res?.ok) return [];
  const json = (await res.json().catch(() => null)) as unknown;
  if (Array.isArray(json)) return json as RawSession[];
  if (json && typeof json === 'object' && Array.isArray((json as { sessions?: unknown }).sessions)) {
    return (json as { sessions: RawSession[] }).sessions;
  }
  return [];
}

function toDevice(row: RawSession, currentId: string | null, fallbackUa: string, requestLocation: string): AuthDevice | null {
  const id = typeof row.id === 'string' ? row.id : null;
  if (!id) return null;
  const ua = typeof row.user_agent === 'string' && row.user_agent.trim() ? row.user_agent : fallbackUa;
  const stamp = row.refreshed_at ?? row.updated_at ?? row.created_at ?? null;
  const current = Boolean(currentId && id === currentId);
  return {
    id,
    name: deviceNameFromUserAgent(ua),
    lastActiveAt: stamp,
    lastActive: current ? 'Now' : formatLastActive(stamp),
    location: current ? requestLocation : '',
    current,
  };
}

export async function GET(request: NextRequest) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const supabase = createRequestClient(request);
    const { data: sessionData } = await supabase.auth.getSession();
    const currentId = sessionIdFromAccessToken(sessionData.session?.access_token);
    const ua = request.headers.get('user-agent') ?? '';
    const location = locationFromRequest(request.headers);
    const rows = await listRawSessions(userResult.user.id);
    const devices = rows
      .map((row) => toDevice(row, currentId, ua, location))
      .filter((item): item is AuthDevice => item != null)
      .sort((a, b) => Number(b.current) - Number(a.current) || (b.lastActiveAt ?? '').localeCompare(a.lastActiveAt ?? ''));

    if (devices.length === 0) {
      devices.push({
        id: currentId ?? 'current',
        name: deviceNameFromUserAgent(ua),
        lastActive: 'Now',
        lastActiveAt: new Date().toISOString(),
        location,
        current: true,
      });
    } else if (currentId && !devices.some((item) => item.current)) {
      const match = devices.find((item) => item.name === deviceNameFromUserAgent(ua));
      if (match) match.current = true;
      else {
        devices.unshift({
          id: currentId,
          name: deviceNameFromUserAgent(ua),
          lastActive: 'Now',
          lastActiveAt: new Date().toISOString(),
          location,
          current: true,
        });
      }
    }

    return NextResponse.json({ devices });
  } catch (err) {
    return apiError(err, '[api/settings/sessions] GET');
  }
}

export async function POST(request: NextRequest) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = (await request.json().catch(() => ({}))) as { action?: string; id?: string };
    const response = NextResponse.json({ ok: true });
    const supabase = createRequestClient(request, (cookies) => {
      cookies.forEach((cookie) => {
        response.cookies.set(cookie.name, cookie.value, cookie.options);
      });
    });

    if (body.action === 'others') {
      const { error } = await supabase.auth.signOut({ scope: 'others' });
      if (error) return apiError(error, '[api/settings/sessions] signOut others');
      return NextResponse.json({ ok: true }, { headers: response.headers });
    }

    if (body.action === 'revoke' && typeof body.id === 'string' && body.id) {
      const { data: sessionData } = await supabase.auth.getSession();
      const currentId = sessionIdFromAccessToken(sessionData.session?.access_token);
      if (currentId && body.id === currentId) {
        const { error } = await supabase.auth.signOut();
        if (error) return apiError(error, '[api/settings/sessions] signOut current');
        return NextResponse.json({ ok: true, signedOut: true }, { headers: response.headers });
      }

      const admin = supabaseServer.auth.admin as {
        deleteUserSession?: (userId: string, sessionId: string) => Promise<{ error: { message?: string } | null }>;
      };
      if (typeof admin.deleteUserSession === 'function') {
        const { error } = await admin.deleteUserSession(userResult.user.id, body.id);
        if (error) return apiError(error, '[api/settings/sessions] deleteUserSession');
        return NextResponse.json({ ok: true });
      }

      const res = await goTrueAdmin(
        `/admin/users/${encodeURIComponent(userResult.user.id)}/sessions/${encodeURIComponent(body.id)}`,
        { method: 'DELETE' }
      );
      if (res && !res.ok) {
        return NextResponse.json({ error: 'Could not sign out that device.' }, { status: 400 });
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  } catch (err) {
    return apiError(err, '[api/settings/sessions] POST');
  }
}
