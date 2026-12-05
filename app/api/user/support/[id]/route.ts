import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/adminAuth';
import { apiError } from '@/lib/apiError';
import { getAppSettings } from '@/lib/appSettings';
import { rateLimit } from '@/lib/rateLimiter';
import { addReply, loadThread, markThreadNotificationsRead, markThreadRead } from '@/lib/supportThreads';

type Context = { params: Promise<{ id: string }> };

/** The full conversation. Opening it marks the team's replies as read. */
export async function GET(request: NextRequest, { params }: Context) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { id } = await params;
    const { thread, threaded } = await loadThread(id);
    if (!thread || thread.userId !== userResult.user.id) {
      return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });
    }
    if (thread.unreadForMember) {
      await Promise.all([markThreadRead(id, 'member'), markThreadNotificationsRead(userResult.user.id, id)]);
    }
    return NextResponse.json(
      { thread: { ...thread, unreadForMember: false }, threaded },
      { headers: { 'cache-control': 'private, no-store' } }
    );
  } catch (err) {
    return apiError(err, '[api/user/support/:id] GET');
  }
}

/** Member reply. Reopens the conversation for the team. */
export async function POST(request: NextRequest, { params }: Context) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  if (!(await getAppSettings()).supportEnabled) {
    return NextResponse.json({ error: 'Messages to the team are paused right now.' }, { status: 403 });
  }

  const rl = await rateLimit(`${userResult.user.id}:support-reply`, 'auth');
  if (!rl.success) {
    return NextResponse.json({ error: 'You are sending quickly. Wait a moment and try again.' }, { status: 429 });
  }

  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const text = typeof body.body === 'string' ? body.body.trim().slice(0, 2000) : '';
    if (!text) return NextResponse.json({ error: 'Write a message before sending.' }, { status: 400 });

    const { thread } = await loadThread(id);
    if (!thread || thread.userId !== userResult.user.id) {
      return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });
    }

    const saved = await addReply({ threadId: id, authorId: userResult.user.id, author: 'member', body: text });
    if (!saved) {
      return NextResponse.json(
        { error: 'Replies are not set up yet. Start a new conversation instead.' },
        { status: 503 }
      );
    }
    const { thread: updated } = await loadThread(id);
    return NextResponse.json({ thread: updated });
  } catch (err) {
    return apiError(err, '[api/user/support/:id] POST');
  }
}
