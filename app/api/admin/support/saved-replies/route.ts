import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { logAdminAction, readAdmin } from '@/lib/adminAccess';
import { apiError, missingRelation, schemaMissingResponse } from '@/lib/apiError';
import { supabaseServer } from '@/lib/supabaseClient';
import type { SavedReply } from '@/lib/supportShared';

const TAG = '[api/admin/support/saved-replies]';
const NEEDS_046 = () => schemaMissingResponse('Saved replies', 'supabase/046_support_tools.sql');

function toReply(row: Record<string, unknown>): SavedReply {
  return {
    id: String(row.id),
    title: String(row.title ?? ''),
    body: String(row.body ?? ''),
    useCount: Number(row.use_count) || 0,
  };
}

function fields(body: Record<string, unknown>): { title: string; body: string } | { error: string } {
  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 80) : '';
  const text = typeof body.body === 'string' ? body.body.trim().slice(0, 2000) : '';
  if (!title) return { error: 'Give the saved reply a short name.' };
  if (!text) return { error: 'Write the reply text.' };
  return { title, body: text };
}

export async function GET(request: NextRequest) {
  const admin = await readAdmin(request);
  if (admin instanceof NextResponse) return admin;
  try {
    const { data, error } = await supabaseServer
      .from('support_saved_replies')
      .select('id, title, body, use_count')
      .order('use_count', { ascending: false })
      .order('title', { ascending: true });
    if (error && missingRelation(error)) return NextResponse.json({ replies: [], available: false });
    if (error) return apiError(error, `${TAG} GET`);
    return NextResponse.json({ replies: (data ?? []).map(toReply), available: true });
  } catch (err) {
    return apiError(err, `${TAG} GET`);
  }
}

export async function POST(request: NextRequest) {
  const admin = await readAdmin(request);
  if (admin instanceof NextResponse) return admin;
  try {
    const parsed = fields(await request.json().catch(() => ({})));
    if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const { data, error } = await supabaseServer
      .from('support_saved_replies')
      .insert({ ...parsed, created_by: admin.id })
      .select('id, title, body, use_count')
      .single();
    if (error && missingRelation(error)) return NEEDS_046();
    if (error) return apiError(error, `${TAG} POST`);
    void logAdminAction(admin.id, 'support.saved_reply', `Saved the reply "${parsed.title}"`);
    return NextResponse.json({ reply: toReply(data) }, { status: 201 });
  } catch (err) {
    return apiError(err, `${TAG} POST`);
  }
}

/** `{ id, title, body }` edits. `{ id, used: true }` counts a use so common replies rise to the top. */
export async function PUT(request: NextRequest) {
  const admin = await readAdmin(request);
  if (admin instanceof NextResponse) return admin;
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const id = typeof body.id === 'string' ? body.id : '';
    if (!id) return NextResponse.json({ error: 'Missing saved reply.' }, { status: 400 });

    if (body.used === true) {
      const { data } = await supabaseServer.from('support_saved_replies').select('use_count').eq('id', id).maybeSingle();
      if (data) {
        await supabaseServer
          .from('support_saved_replies')
          .update({ use_count: (Number(data.use_count) || 0) + 1 })
          .eq('id', id);
      }
      return NextResponse.json({ ok: true });
    }

    const parsed = fields(body);
    if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const { data, error } = await supabaseServer
      .from('support_saved_replies')
      .update({ ...parsed, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('id, title, body, use_count')
      .single();
    if (error && missingRelation(error)) return NEEDS_046();
    if (error) return apiError(error, `${TAG} PUT`);
    return NextResponse.json({ reply: toReply(data) });
  } catch (err) {
    return apiError(err, `${TAG} PUT`);
  }
}

export async function DELETE(request: NextRequest) {
  const admin = await readAdmin(request);
  if (admin instanceof NextResponse) return admin;
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const id = typeof body.id === 'string' ? body.id : '';
    if (!id) return NextResponse.json({ error: 'Missing saved reply.' }, { status: 400 });
    const { error } = await supabaseServer.from('support_saved_replies').delete().eq('id', id);
    if (error && missingRelation(error)) return NEEDS_046();
    if (error) return apiError(error, `${TAG} DELETE`);
    void logAdminAction(admin.id, 'support.saved_reply', 'Deleted a saved reply');
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err, `${TAG} DELETE`);
  }
}
