import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { logAdminAction, readAdmin } from '@/lib/adminAccess';
import { supabaseServer } from '@/lib/supabaseClient';
import { apiError, missingColumn, missingRelation, schemaMissingResponse } from '@/lib/apiError';
import { loadThreads, type SupportTeammate, type SupportThread } from '@/lib/supportThreads';
import { fullNameFromUser } from '@/lib/userName';

/** Conversations kept in user metadata before support_messages existed. */
async function listFromMetadata(): Promise<SupportThread[]> {
  const { data, error } = await supabaseServer.auth.admin.listUsers({ perPage: 1000 });
  if (error || !data?.users) return [];
  const items: SupportThread[] = [];
  for (const user of data.users) {
    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    if (!Array.isArray(meta.support_messages)) continue;
    for (const entry of meta.support_messages) {
      if (!entry || typeof entry !== 'object') continue;
      const row = entry as Record<string, unknown>;
      const message = typeof row.message === 'string' ? row.message.trim() : '';
      if (!message) continue;
      const id = typeof row.id === 'string' ? row.id : `${user.id}-${items.length}`;
      const createdAt = typeof row.createdAt === 'string' ? row.createdAt : new Date().toISOString();
      const reply = typeof row.adminReply === 'string' ? row.adminReply : null;
      const entries = [
        { id: `${id}-0`, author: 'member' as const, body: message, createdAt },
        ...(reply
          ? [{ id: `${id}-r`, author: 'admin' as const, body: reply, createdAt: String(row.repliedAt ?? createdAt) }]
          : []),
      ];
      const last = entries[entries.length - 1]!;
      const status = row.status === 'replied' ? 'replied' : row.status === 'closed' ? 'closed' : 'open';
      items.push({
        id,
        userId: user.id,
        name: fullNameFromUser(user, '') || null,
        email: user.email ?? null,
        contextPath: typeof row.contextPath === 'string' ? row.contextPath : null,
        status,
        createdAt,
        lastActivityAt: last.createdAt,
        lastAuthor: last.author,
        preview: last.body.slice(0, 160),
        unreadForMember: false,
        needsReply: status === 'open',
        waitingSince: status === 'open' && last.author === 'member' ? createdAt : null,
        assignedTo: null,
        entries,
      });
    }
  }
  return items.sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
}

async function loadTeam(): Promise<SupportTeammate[]> {
  const { data } = await supabaseServer.from('user_roles').select('user_id').eq('role', 'admin');
  const ids = (data ?? []).map((row) => String(row.user_id)).slice(0, 50);
  const team = await Promise.all(
    ids.map(async (id) => {
      const { data: userData } = await supabaseServer.auth.admin.getUserById(id);
      const user = userData?.user;
      const name = user ? fullNameFromUser(user, '') || user.email || 'Admin' : 'Admin';
      return { id, name };
    })
  );
  return team.sort((a, b) => a.name.localeCompare(b.name));
}

/** `?count=1` returns just the number of conversations waiting on the team. */
export async function GET(request: NextRequest) {
  const admin = await readAdmin(request);
  if (admin instanceof NextResponse) return admin;

  try {
    const result = await loadThreads({ limit: 300 });
    const threads = result.missing ? await listFromMetadata() : result.threads;
    const waiting = threads.filter((thread) => thread.needsReply).length;
    if (request.nextUrl.searchParams.get('count')) {
      return NextResponse.json({ waiting });
    }
    const team = await loadTeam();
    return NextResponse.json({ threads, threaded: result.threaded, waiting, team, me: admin.id });
  } catch (err) {
    return apiError(err, '[api/admin/support] GET');
  }
}

/**
 * `{ id, status: 'closed' | 'open' }` closes or reopens a conversation.
 * `{ id, userId, reply }` is the single-reply path used until 042 runs.
 */
export async function PATCH(request: NextRequest) {
  const admin = await readAdmin(request);
  if (admin instanceof NextResponse) return admin;

  try {
    const body = await request.json().catch(() => ({}));
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    const userId = typeof body.userId === 'string' ? body.userId.trim() : '';
    const reply = typeof body.reply === 'string' ? body.reply.trim().slice(0, 2000) : '';
    if (!id) return NextResponse.json({ error: 'Message ID is required.' }, { status: 400 });

    const now = new Date().toISOString();

    if ('assignedTo' in body) {
      const assignee = typeof body.assignedTo === 'string' && body.assignedTo ? body.assignedTo : null;
      if (assignee) {
        const { data: role } = await supabaseServer
          .from('user_roles')
          .select('role')
          .eq('user_id', assignee)
          .maybeSingle();
        if (role?.role !== 'admin') {
          return NextResponse.json({ error: 'Choose someone on the admin team.' }, { status: 400 });
        }
      }
      const { error } = await supabaseServer
        .from('support_messages')
        .update({ assigned_to: assignee, assigned_at: assignee ? now : null })
        .eq('id', id);
      if (error && missingColumn(error)) {
        return schemaMissingResponse('Assigning conversations', 'supabase/046_support_tools.sql');
      }
      if (error) return apiError(error, '[api/admin/support] PATCH assign');
      void logAdminAction(
        admin.id,
        'support.assign',
        assignee === admin.id
          ? 'Took a member conversation'
          : assignee
            ? 'Assigned a member conversation'
            : 'Unassigned a member conversation'
      );
      return NextResponse.json({ ok: true, assignedTo: assignee });
    }

    if (!reply && (body.status === 'closed' || body.status === 'open')) {
      const { error } = await supabaseServer.from('support_messages').update({ status: body.status }).eq('id', id);
      if (error && !missingRelation(error)) return apiError(error, '[api/admin/support] PATCH status');
      if (error) {
        return NextResponse.json({ error: 'Run supabase/036_support_messages.sql to manage conversations.' }, { status: 503 });
      }
      void logAdminAction(
        admin.id,
        body.status === 'closed' ? 'support.close' : 'support.reopen',
        `${body.status === 'closed' ? 'Closed' : 'Reopened'} a member conversation`
      );
      return NextResponse.json({ ok: true });
    }

    if (!reply) return NextResponse.json({ error: 'Write a reply before sending.' }, { status: 400 });

    const { error } = await supabaseServer
      .from('support_messages')
      .update({ admin_reply: reply, replied_at: now, replied_by: admin.id, status: 'replied' })
      .eq('id', id);

    if (error) {
      if (!missingRelation(error)) return apiError(error, '[api/admin/support] PATCH');
      if (!userId) {
        return NextResponse.json({ error: 'Member account not found for this message.' }, { status: 400 });
      }
      const { data: userRes, error: userErr } = await supabaseServer.auth.admin.getUserById(userId);
      if (userErr || !userRes?.user) {
        return NextResponse.json({ error: 'Could not load member account.' }, { status: 404 });
      }
      const meta = (userRes.user.user_metadata ?? {}) as Record<string, unknown>;
      const list = Array.isArray(meta.support_messages) ? meta.support_messages : [];
      const nextList = list.map((entry) =>
        entry && typeof entry === 'object' && (entry as Record<string, unknown>).id === id
          ? { ...(entry as Record<string, unknown>), status: 'replied', adminReply: reply, repliedAt: now }
          : entry
      );
      const { error: saveErr } = await supabaseServer.auth.admin.updateUserById(userId, {
        user_metadata: { ...meta, support_messages: nextList },
      });
      if (saveErr) return apiError(saveErr, '[api/admin/support] PATCH fallback');
    }

    void logAdminAction(admin.id, 'support.reply', 'Replied to a member message');
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err, '[api/admin/support] PATCH');
  }
}
