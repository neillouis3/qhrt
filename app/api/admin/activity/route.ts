import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { ADMIN_TIER_OWNER, readAdmin, requireOwner } from '@/lib/adminAccess';
import { missingRelation, schemaMissingResponse } from '@/lib/apiError';
import { supabaseServer } from '@/lib/supabaseClient';

type ActivityEntry = {
  id: string;
  email: string;
  action: string;
  area: string;
  title: string;
  summary: string;
  at: string;
};

const AREAS: Record<string, string> = {
  module: 'Modules',
  chapter: 'Chapters',
  questionnaire: 'Questionnaires',
  workbook: 'Workbooks',
  badge: 'Badges',
  theme: 'Themes',
  journal: 'Journal',
  user: 'Accounts',
  admin: 'Accounts',
  content: 'Content',
  announcement: 'Announcements',
  broadcast: 'Broadcasts',
  moderation: 'Moderation',
  platform: 'Platform',
  pricing: 'Pricing',
  promo: 'Pricing',
  export: 'Exports',
  support: 'Messages',
};

function areaFor(action: string): string {
  return AREAS[action.split('.')[0] ?? ''] ?? 'Content';
}

function titleFor(action: string, summary: string): string {
  const labels: Record<string, string> = {
    'module.create': 'Created a module',
    'module.update': 'Updated a module',
    'module.visibility': 'Changed module visibility',
    'module.delete': 'Deleted a module',
    'chapter.create': 'Added a chapter',
    'chapter.update': 'Updated a chapter',
    'chapter.reorder': 'Reordered chapters',
    'chapter.visibility': 'Changed chapter visibility',
    'chapter.delete': 'Deleted a chapter',
    'questionnaire.create': 'Created a questionnaire',
    'questionnaire.update': 'Updated a questionnaire',
    'questionnaire.delete': 'Deleted a questionnaire',
    'workbook.create': 'Added a workbook',
    'workbook.update': 'Updated a workbook',
    'workbook.delete': 'Deleted a workbook',
    'badge.update': 'Updated a badge',
    'theme.update': 'Saved a reflection theme',
    'journal.delete': 'Deleted a journal entry',
    'user.role': 'Changed an account role',
    'user.delete': 'Deleted an account',
    'user.reset': 'Sent a password reset',
    'admin.appoint': 'Appointed a content admin',
    'admin.remove': 'Removed admin access',
    'content.module': 'Saved a module',
    'content.chapter': 'Saved a chapter',
    'content.questionnaire': 'Saved a questionnaire',
    'content.workbook': 'Saved a workbook',
    'content.theme': 'Saved a reflection theme',
    'announcement.create': 'Created an announcement',
    'announcement.update': 'Updated an announcement',
    'announcement.delete': 'Deleted an announcement',
    'broadcast.send': 'Sent a broadcast',
    'broadcast.delete': 'Withdrew a broadcast',
    'moderation.testimonial': 'Reviewed a testimonial',
    'moderation.faq': 'Handled a FAQ question',
    'moderation.delete': 'Deleted a submission',
    'platform.update': 'Changed platform settings',
    'pricing.update': 'Changed pricing',
    'promo.create': 'Created a promo code',
    'promo.update': 'Updated a promo code',
    'export.csv': 'Exported data',
    'support.reply': 'Replied to a member',
    'support.close': 'Closed a conversation',
    'support.reopen': 'Reopened a conversation',
  };
  return labels[action] ?? summary;
}

async function savedRows(
  table: string,
  titleColumn: 'title' | 'label',
  area: string,
  action: string,
  verb: string
): Promise<ActivityEntry[]> {
  const { data, error } = await supabaseServer
    .from(table)
    .select(`id, ${titleColumn}, updated_at`)
    .order('updated_at', { ascending: false })
    .limit(40);
  if (error) {
    if (!missingRelation(error)) console.error('[admin-activity]', table, error.message);
    return [];
  }
  return (data ?? []).map((row) => {
    const record = row as { id: string; title?: string; label?: string; updated_at: string };
    const name = String(record[titleColumn] ?? 'Untitled');
    return {
      id: `${action}:${record.id}`,
      email: '',
      action,
      area,
      title: titleFor(action, verb),
      summary: `${verb} ${name}.`,
      at: record.updated_at,
    };
  });
}

function coveredByLog(row: ActivityEntry, logged: ActivityEntry[]): boolean {
  const name = row.summary.replace(/^Saved the \w+ /i, '').replace(/\.$/, '').toLowerCase();
  const at = new Date(row.at).getTime();
  return logged.some((entry) => {
    const sameTime = Math.abs(new Date(entry.at).getTime() - at) < 2 * 60 * 1000;
    return sameTime && entry.summary.toLowerCase().includes(name);
  });
}

export async function GET(request: NextRequest) {
  const mine = new URL(request.url).searchParams.get('scope') === 'mine';
  const actor = mine ? await readAdmin(request) : await requireOwner(request);
  if (actor instanceof NextResponse) return actor;

  const activity = supabaseServer
    .from('admin_activity')
    .select('id, actor_id, action, summary, created_at')
    .order('created_at', { ascending: false })
    .limit(200);
  const { data, error } = await (mine ? activity.eq('actor_id', actor.id) : activity.neq('actor_id', actor.id));

  if (error && (error.code === 'PGRST205' || error.code === '42P01')) {
    return schemaMissingResponse('Admin activity', 'supabase/033_admin_tiers.sql');
  }
  if (error) return NextResponse.json({ error: 'Could not load the activity log.' }, { status: 500 });

  if (mine) {
    const logged: ActivityEntry[] = (data ?? []).map((row) => ({
      id: row.id,
      email: '',
      action: row.action,
      area: areaFor(row.action),
      title: titleFor(row.action, row.summary),
      summary: row.summary,
      at: row.created_at,
    }));
    const saved =
      actor.tier === ADMIN_TIER_OWNER
        ? (
            await Promise.all([
              savedRows('learning_modules', 'title', 'Modules', 'content.module', 'Saved the module'),
              savedRows('module_lessons', 'title', 'Chapters', 'content.chapter', 'Saved the chapter'),
              savedRows('assessments', 'title', 'Questionnaires', 'content.questionnaire', 'Saved the questionnaire'),
              savedRows('workbooks', 'title', 'Workbooks', 'content.workbook', 'Saved the workbook'),
              savedRows('reflection_themes', 'label', 'Themes', 'content.theme', 'Saved the theme'),
            ])
          )
            .flat()
            .filter((row) => !coveredByLog(row, logged))
        : [];
    const entries = [...logged, ...saved]
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
      .slice(0, 200);
    return NextResponse.json({ entries });
  }

  const { data: authList } = await supabaseServer.auth.admin.listUsers({ perPage: 1000 });
  const emails = new Map<string, string>();
  for (const user of authList?.users ?? []) {
    if (user.email) emails.set(user.id, user.email);
  }

  const roleQuery = await supabaseServer
    .from('user_roles')
    .select('user_id, admin_tier')
    .eq('role', 'admin')
    .neq('user_id', actor.id);
  const roleRows =
    roleQuery.error?.code === '42703'
      ? (
          await supabaseServer.from('user_roles').select('user_id').eq('role', 'admin').neq('user_id', actor.id)
        ).data?.map((row) => ({ user_id: row.user_id as string, admin_tier: null }))
      : roleQuery.data;

  const admins = (roleRows ?? [])
    .map((row) => ({
      email: emails.get(row.user_id) ?? 'Unknown',
      tier: row.admin_tier === 1 ? 1 : 0,
    }))
    .sort((a, b) => a.tier - b.tier || a.email.localeCompare(b.email));

  const entries: ActivityEntry[] = (data ?? []).map((row) => ({
    id: row.id,
    email: emails.get(row.actor_id) ?? 'Unknown',
    action: row.action,
    area: areaFor(row.action),
    title: titleFor(row.action, row.summary),
    summary: row.summary,
    at: row.created_at,
  }));

  return NextResponse.json({ entries, admins });
}
