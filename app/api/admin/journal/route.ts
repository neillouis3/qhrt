import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { supabaseServer } from '@/lib/supabaseClient';
import { logAdminAction, requireOwner } from '@/lib/adminAccess';
import { requireAdmin } from '@/lib/adminAuth';
import { DIARY_MOODS, type DiaryMood } from '@/lib/types/diary';

type EntryRow = {
  id: string;
  user_id: string;
  entry_date: string;
  title: string | null;
  body: string;
  mood: number | null;
  created_at: string;
};

function moodLabel(mood: number | null): string | null {
  if (mood == null || mood < 1 || mood > 5) return null;
  return DIARY_MOODS.find((item) => item.value === (mood as DiaryMood))?.label ?? null;
}

export async function GET(request: NextRequest) {
  const authCheck = await requireAdmin(request);
  if (authCheck) return authCheck;

  try {
    const [{ data, error }, authList] = await Promise.all([
      supabaseServer
        .from('diary_entries')
        .select('id, user_id, entry_date, title, body, mood, created_at')
        .order('entry_date', { ascending: false })
        .order('created_at', { ascending: false }),
      supabaseServer.auth.admin.listUsers({ perPage: 1000 }),
    ]);

    if (error) {
      return NextResponse.json({ error: 'Could not load journal entries.' }, { status: 500 });
    }

    const emails = new Map<string, string>();
    for (const user of authList.data?.users ?? []) {
      if (user.email) emails.set(user.id, user.email);
    }

    const entries = ((data ?? []) as EntryRow[]).map((row) => ({
      id: row.id,
      email: emails.get(row.user_id) ?? 'Unknown',
      entryDate: String(row.entry_date).slice(0, 10),
      title: row.title?.trim() || 'Journal entry',
      body: row.body ?? '',
      mood: moodLabel(row.mood),
    }));

    return NextResponse.json({ entries });
  } catch (err) {
    console.error('[api/admin/journal]', err);
    return NextResponse.json({ error: 'Could not load journal entries.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const actor = await requireOwner(request);
  if (actor instanceof NextResponse) return actor;

  const id = new URL(request.url).searchParams.get('id')?.trim() ?? '';
  if (!id) return NextResponse.json({ error: 'Choose an entry to delete.' }, { status: 400 });

  const { error } = await supabaseServer.from('diary_entries').delete().eq('id', id);
  if (error) {
    console.error('[api/admin/journal] DELETE', error);
    return NextResponse.json({ error: 'Could not delete that entry.' }, { status: 500 });
  }
  await logAdminAction(actor.id, 'journal.delete', 'Deleted a journal entry.');
  return NextResponse.json({ ok: true });
}
