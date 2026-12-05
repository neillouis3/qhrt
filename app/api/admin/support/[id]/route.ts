import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { logAdminAction, readAdmin } from '@/lib/adminAccess';
import { apiError, missingColumn } from '@/lib/apiError';
import { supabaseServer } from '@/lib/supabaseClient';
import { emailReply } from '@/lib/email/triggers';
import { addReply, loadThread, markThreadRead, notifyMemberOfReply } from '@/lib/supportThreads';

type Context = { params: Promise<{ id: string }> };

/** The full conversation. Opening it clears "Needs reply" until the member writes again. */
export async function GET(request: NextRequest, { params }: Context) {
  const admin = await readAdmin(request);
  if (admin instanceof NextResponse) return admin;

  try {
    const { id } = await params;
    const { thread, threaded } = await loadThread(id);
    if (!thread) return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });
    if (threaded) await markThreadRead(id, 'admin');
    return NextResponse.json({ thread, threaded });
  } catch (err) {
    return apiError(err, '[api/admin/support/:id] GET');
  }
}

/** Team reply. The member is notified in the bell and Inbox. */
export async function POST(request: NextRequest, { params }: Context) {
  const admin = await readAdmin(request);
  if (admin instanceof NextResponse) return admin;

  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const text = typeof body.body === 'string' ? body.body.trim().slice(0, 2000) : '';
    if (!text) return NextResponse.json({ error: 'Write a reply before sending.' }, { status: 400 });

    const { thread } = await loadThread(id);
    if (!thread) return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });

    const threaded = await addReply({ threadId: id, authorId: admin.id, author: 'admin', body: text });
    if (!threaded) {
      const { error } = await supabaseServer
        .from('support_messages')
        .update({
          admin_reply: text,
          replied_at: new Date().toISOString(),
          replied_by: admin.id,
          status: 'replied',
        })
        .eq('id', id);
      if (error) return apiError(error, '[api/admin/support/:id] POST legacy');
    }

    if (threaded && !thread.assignedTo) {
      const { error: assignError } = await supabaseServer
        .from('support_messages')
        .update({ assigned_to: admin.id, assigned_at: new Date().toISOString() })
        .eq('id', id)
        .is('assigned_to', null);
      if (assignError && !missingColumn(assignError)) console.error('[support] auto-assign:', assignError.message);
    }

    if (thread.userId) {
      await notifyMemberOfReply(thread.userId, id, text);
      emailReply({ userId: thread.userId, threadId: id, replyId: String(Date.now()), preview: text });
    }
    void logAdminAction(admin.id, 'support.reply', `Replied to ${thread.email || thread.name || 'a member'}`);

    const { thread: updated } = await loadThread(id);
    return NextResponse.json({ thread: updated, threaded });
  } catch (err) {
    return apiError(err, '[api/admin/support/:id] POST');
  }
}
