import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { missingRelation } from '@/lib/apiError';
import { logAdminAction, requireOwner } from '@/lib/adminAccess';
import { supabaseServer } from '@/lib/supabaseClient';

export async function GET(request: NextRequest, context: { params: Promise<{ userId: string }> }) {
  const actor = await requireOwner(request);
  if (actor instanceof NextResponse) return actor;
  const { userId } = await context.params;
  if (!userId) return NextResponse.json({ error: 'Choose a person.' }, { status: 400 });

  const { data, error } = await supabaseServer
    .from('admin_notes')
    .select('body, updated_at')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) {
    if (missingRelation(error)) return NextResponse.json({ body: '', updatedAt: null, missing: true });
    return NextResponse.json({ error: 'Could not load the note.' }, { status: 500 });
  }
  return NextResponse.json({
    body: typeof data?.body === 'string' ? data.body : '',
    updatedAt: typeof data?.updated_at === 'string' ? data.updated_at : null,
    missing: false,
  });
}

export async function PUT(request: NextRequest, context: { params: Promise<{ userId: string }> }) {
  const actor = await requireOwner(request);
  if (actor instanceof NextResponse) return actor;
  const { userId } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { body?: string };
  const note = typeof body.body === 'string' ? body.body.slice(0, 4000) : '';
  if (!userId) return NextResponse.json({ error: 'Choose a person.' }, { status: 400 });

  const { error } = await supabaseServer.from('admin_notes').upsert(
    {
      user_id: userId,
      body: note,
      updated_at: new Date().toISOString(),
      updated_by: actor.id,
    },
    { onConflict: 'user_id' }
  );
  if (error) {
    if (missingRelation(error)) {
      return NextResponse.json(
        { error: 'Private notes are not set up yet. Run supabase/034_admin_notes.sql.' },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: 'Could not save the note.' }, { status: 500 });
  }
  await logAdminAction(actor.id, 'account.note', 'Updated a private account note.');
  return NextResponse.json({ ok: true });
}
