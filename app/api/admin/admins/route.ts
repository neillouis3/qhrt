import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { ADMIN_TIER_CONTENT, ADMIN_TIER_OWNER, logAdminAction, requireOwner } from '@/lib/adminAccess';
import { schemaMissingResponse } from '@/lib/apiError';
import { supabaseServer } from '@/lib/supabaseClient';

async function emails(): Promise<Map<string, string>> {
  const { data } = await supabaseServer.auth.admin.listUsers({ perPage: 1000 });
  const map = new Map<string, string>();
  for (const user of data?.users ?? []) {
    if (user.email) map.set(user.id, user.email);
  }
  return map;
}

async function ownerCount(): Promise<number> {
  const { count, error } = await supabaseServer
    .from('user_roles')
    .select('user_id', { count: 'exact', head: true })
    .eq('role', 'admin')
    .eq('admin_tier', ADMIN_TIER_OWNER);
  if (error) throw error;
  return count ?? 0;
}

export async function GET(request: NextRequest) {
  const actor = await requireOwner(request);
  if (actor instanceof NextResponse) return actor;

  const { data, error } = await supabaseServer.from('user_roles').select('user_id, role, admin_tier');
  if (error?.code === '42703') {
    return schemaMissingResponse('Admin tiers', 'supabase/033_admin_tiers.sql');
  }
  if (error) return NextResponse.json({ error: 'Could not load admins.' }, { status: 500 });

  const names = await emails();
  const admins = [];
  const members = [];
  for (const row of data ?? []) {
    const email = names.get(row.user_id) ?? 'Unknown';
    if (row.role === 'admin') {
      admins.push({
        id: row.user_id,
        email,
        tier: row.admin_tier === ADMIN_TIER_CONTENT ? ADMIN_TIER_CONTENT : ADMIN_TIER_OWNER,
      });
    } else {
      members.push({ id: row.user_id, email });
    }
  }
  admins.sort((a, b) => a.tier - b.tier || a.email.localeCompare(b.email));
  members.sort((a, b) => a.email.localeCompare(b.email));
  return NextResponse.json({ admins, members });
}

export async function POST(request: NextRequest) {
  const actor = await requireOwner(request);
  if (actor instanceof NextResponse) return actor;

  const body = await request.json().catch(() => null);
  const userId = body && typeof body.userId === 'string' ? body.userId : '';
  if (!userId) return NextResponse.json({ error: 'Choose a person to appoint.' }, { status: 400 });
  if (userId === actor.id) return NextResponse.json({ error: 'You are already the main admin.' }, { status: 400 });

  const { data: existing, error: readError } = await supabaseServer
    .from('user_roles')
    .select('role, admin_tier')
    .eq('user_id', userId)
    .maybeSingle();
  if (readError?.code === '42703') return schemaMissingResponse('Admin tiers', 'supabase/033_admin_tiers.sql');
  if (readError) return NextResponse.json({ error: 'Could not update that account.' }, { status: 500 });
  if (existing?.role === 'admin' && existing.admin_tier !== ADMIN_TIER_CONTENT) {
    return NextResponse.json({ error: 'That account is already a main admin.' }, { status: 400 });
  }

  const write = existing
    ? supabaseServer.from('user_roles').update({ role: 'admin', admin_tier: ADMIN_TIER_CONTENT }).eq('user_id', userId)
    : supabaseServer.from('user_roles').insert({ user_id: userId, role: 'admin', admin_tier: ADMIN_TIER_CONTENT });
  const { error } = await write;
  if (error?.code === '42703') return schemaMissingResponse('Admin tiers', 'supabase/033_admin_tiers.sql');
  if (error) return NextResponse.json({ error: 'Could not appoint that admin.' }, { status: 500 });

  const names = await emails();
  const email = names.get(userId) ?? 'that account';
  await logAdminAction(actor.id, 'admin.appoint', `Appointed ${email} as a content admin.`);
  return NextResponse.json({ ok: true });
}

export async function PATCH(request: NextRequest) {
  const actor = await requireOwner(request);
  if (actor instanceof NextResponse) return actor;

  const body = await request.json().catch(() => null);
  const userId = body && typeof body.userId === 'string' ? body.userId : '';
  const tier = body?.tier === ADMIN_TIER_OWNER || body?.tier === ADMIN_TIER_CONTENT ? body.tier : null;
  if (!userId || tier == null) return NextResponse.json({ error: 'Choose an admin and a tier.' }, { status: 400 });
  if (userId === actor.id) return NextResponse.json({ error: 'You cannot change your own tier.' }, { status: 400 });

  const { data: existing, error: readError } = await supabaseServer
    .from('user_roles')
    .select('role, admin_tier')
    .eq('user_id', userId)
    .maybeSingle();
  if (readError?.code === '42703') return schemaMissingResponse('Admin tiers', 'supabase/033_admin_tiers.sql');
  if (readError) return NextResponse.json({ error: 'Could not update that account.' }, { status: 500 });
  if (!existing || existing.role !== 'admin') {
    return NextResponse.json({ error: 'That account is not an admin.' }, { status: 400 });
  }

  const current = existing.admin_tier === ADMIN_TIER_CONTENT ? ADMIN_TIER_CONTENT : ADMIN_TIER_OWNER;
  if (current === tier) return NextResponse.json({ ok: true });
  if (current === ADMIN_TIER_OWNER && tier === ADMIN_TIER_CONTENT) {
    const owners = await ownerCount().catch(() => 1);
    if (owners <= 1) return NextResponse.json({ error: 'Keep at least one main admin.' }, { status: 400 });
  }

  const { error } = await supabaseServer.from('user_roles').update({ admin_tier: tier }).eq('user_id', userId);
  if (error?.code === '42703') return schemaMissingResponse('Admin tiers', 'supabase/033_admin_tiers.sql');
  if (error) return NextResponse.json({ error: 'Could not change that tier.' }, { status: 500 });

  const names = await emails();
  const email = names.get(userId) ?? 'that account';
  await logAdminAction(
    actor.id,
    tier === ADMIN_TIER_OWNER ? 'admin.promote' : 'admin.demote',
    tier === ADMIN_TIER_OWNER
      ? `Promoted ${email} to main admin.`
      : `Moved ${email} to content admin.`
  );
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const actor = await requireOwner(request);
  if (actor instanceof NextResponse) return actor;

  const body = await request.json().catch(() => null);
  const userId = body && typeof body.userId === 'string' ? body.userId : '';
  if (!userId) return NextResponse.json({ error: 'Choose an admin to remove.' }, { status: 400 });

  const { data: existing, error: readError } = await supabaseServer
    .from('user_roles')
    .select('role, admin_tier')
    .eq('user_id', userId)
    .maybeSingle();
  if (readError) return NextResponse.json({ error: 'Could not update that account.' }, { status: 500 });
  if (!existing || existing.role !== 'admin') {
    return NextResponse.json({ error: 'That account is not an admin.' }, { status: 400 });
  }
  if (existing.admin_tier !== ADMIN_TIER_CONTENT) {
    const owners = await ownerCount().catch(() => 1);
    if (owners <= 1 || userId === actor.id) {
      return NextResponse.json({ error: 'Keep at least one main admin.' }, { status: 400 });
    }
  }

  const { error } = await supabaseServer
    .from('user_roles')
    .update({ role: 'user', admin_tier: null })
    .eq('user_id', userId);
  if (error) return NextResponse.json({ error: 'Could not remove that admin.' }, { status: 500 });

  const names = await emails();
  await logAdminAction(actor.id, 'admin.remove', `Removed admin access from ${names.get(userId) ?? 'that account'}.`);
  return NextResponse.json({ ok: true });
}
