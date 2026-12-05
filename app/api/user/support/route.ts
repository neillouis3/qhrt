import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/adminAuth';
import { supabaseServer } from '@/lib/supabaseClient';
import { apiError, missingRelation } from '@/lib/apiError';
import { getAppSettings } from '@/lib/appSettings';
import { loadThread, loadThreads, type SupportThread } from '@/lib/supportThreads';
import { fullNameFromUser } from '@/lib/userName';

const NO_STORE = { 'cache-control': 'private, no-store' };

/** Threads kept in user metadata before support_messages existed. */
function fromMetadata(userId: string, meta: Record<string, unknown>): SupportThread[] {
  const raw = meta.support_messages;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .filter((item) => typeof item.message === 'string' && item.message.trim().length > 0)
    .map((item): SupportThread => {
      const createdAt = typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString();
      const id = typeof item.id === 'string' ? item.id : crypto.randomUUID();
      const reply = typeof item.adminReply === 'string' ? item.adminReply : null;
      const entries = [
        { id: `${id}-0`, author: 'member' as const, body: String(item.message), createdAt },
        ...(reply
          ? [
              {
                id: `${id}-reply`,
                author: 'admin' as const,
                body: reply,
                createdAt: typeof item.repliedAt === 'string' ? item.repliedAt : createdAt,
              },
            ]
          : []),
      ];
      const last = entries[entries.length - 1]!;
      return {
        id,
        userId,
        name: null,
        email: null,
        contextPath: typeof item.contextPath === 'string' ? item.contextPath : null,
        status: item.status === 'replied' ? 'replied' : item.status === 'closed' ? 'closed' : 'open',
        createdAt,
        lastActivityAt: last.createdAt,
        lastAuthor: last.author,
        preview: last.body.slice(0, 160),
        unreadForMember: false,
        needsReply: false,
        waitingSince: null,
        assignedTo: null,
        entries,
      };
    })
    .sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
}

export async function GET(request: NextRequest) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { threads, threaded, missing } = await loadThreads({ userId: userResult.user.id, limit: 50 });
    const list = missing
      ? fromMetadata(userResult.user.id, (userResult.user.user_metadata ?? {}) as Record<string, unknown>)
      : threads;
    return NextResponse.json(
      {
        threads: list,
        threaded,
        unread: list.filter((thread) => thread.unreadForMember).length,
      },
      { headers: NO_STORE }
    );
  } catch (err) {
    return apiError(err, '[api/user/support] GET');
  }
}

/** Starts a new conversation. */
export async function POST(request: NextRequest) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  if (!(await getAppSettings()).supportEnabled) {
    return NextResponse.json({ error: 'Messages to the team are paused right now.' }, { status: 403 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 2000) : '';
    const contextPath =
      typeof body.contextPath === 'string' && body.contextPath.startsWith('/')
        ? body.contextPath.slice(0, 200)
        : null;

    if (!message) {
      return NextResponse.json({ error: 'Write a message before sending.' }, { status: 400 });
    }

    const user = userResult.user;
    const name = fullNameFromUser(user, '');
    const { data, error } = await supabaseServer
      .from('support_messages')
      .insert({
        user_id: user.id,
        email: user.email ?? null,
        name: name || null,
        context_path: contextPath,
        message,
        status: 'open',
      })
      .select('id')
      .single();

    if (error) {
      if (missingRelation(error)) {
        const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
        const item = {
          id: crypto.randomUUID(),
          message,
          contextPath,
          status: 'open',
          adminReply: null,
          repliedAt: null,
          createdAt: new Date().toISOString(),
        };
        const existing = Array.isArray(meta.support_messages) ? meta.support_messages : [];
        const { error: updateErr } = await supabaseServer.auth.admin.updateUserById(user.id, {
          user_metadata: { ...meta, support_messages: [item, ...existing].slice(0, 20) },
        });
        if (updateErr) return apiError(updateErr, '[api/user/support] POST fallback');
        const [thread] = fromMetadata(user.id, { support_messages: [item] });
        return NextResponse.json({ thread }, { status: 201 });
      }
      return apiError(error, '[api/user/support] POST');
    }

    const { thread } = await loadThread(String(data.id));
    return NextResponse.json({ thread }, { status: 201 });
  } catch (err) {
    return apiError(err, '[api/user/support] POST');
  }
}
