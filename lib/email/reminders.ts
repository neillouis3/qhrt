import { entitledOfferKeys } from '@/lib/billing/access';
import { moduleAccessFromKeys } from '@/lib/billing/catalog';
import { emailLogAvailable, sendMemberEmail } from '@/lib/email/send';
import { reminderEmail } from '@/lib/email/templates';
import { nextLessonHomeNext } from '@/lib/home';
import { loadModules, withUserCompletions, type LearningModule } from '@/lib/modules';
import { supabaseServer } from '@/lib/supabaseClient';

const DAY = 86_400_000;
const QUIET_AFTER_DAYS = 7;
const GIVE_UP_AFTER_DAYS = 30;
const MAX_SENDS_PER_RUN = 200;

type ActivitySource = { table: string; column: string };

const ACTIVITY: ActivitySource[] = [
  { table: 'module_lesson_completions', column: 'completed_at' },
  { table: 'diary_entries', column: 'created_at' },
  { table: 'reflection_sessions', column: 'updated_at' },
  { table: 'assessment_submissions', column: 'created_at' },
];

function later(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  return Date.parse(a) >= Date.parse(b) ? a : b;
}

async function latestActivity(userIds: string[]): Promise<Map<string, string>> {
  const latest = new Map<string, string>();
  for (const source of ACTIVITY) {
    for (let i = 0; i < userIds.length; i += 200) {
      const chunk = userIds.slice(i, i + 200);
      const since = new Date(
        Date.now() - (GIVE_UP_AFTER_DAYS + QUIET_AFTER_DAYS) * DAY
      ).toISOString();
      const { data, error } = await supabaseServer
        .from(source.table)
        .select(`user_id, ${source.column}`)
        .in('user_id', chunk)
        .gte(source.column, since)
        .order(source.column, { ascending: false })
        .limit(5000);
      if (error) continue;
      for (const row of (data ?? []) as unknown as Array<Record<string, unknown>>) {
        const userId = typeof row.user_id === 'string' ? row.user_id : null;
        const at = typeof row[source.column] === 'string' ? (row[source.column] as string) : null;
        if (!userId || !at) continue;
        const merged = later(latest.get(userId) ?? null, at);
        if (merged) latest.set(userId, merged);
      }
    }
  }
  return latest;
}

async function staffIds(): Promise<Set<string>> {
  const { data } = await supabaseServer
    .from('user_roles')
    .select('user_id, role')
    .neq('role', 'user');
  return new Set((data ?? []).map((row) => String(row.user_id)));
}

async function nextStepFor(userId: string, modules: LearningModule[]) {
  try {
    const [withProgress, keys] = await Promise.all([
      withUserCompletions(modules, userId),
      entitledOfferKeys(userId),
    ]);
    const next = nextLessonHomeNext(
      withProgress.map((module) => ({ ...module, access: moduleAccessFromKeys(module.slug, keys) }))
    );
    return next ? { title: next.title, detail: next.description, href: next.href } : null;
  } catch {
    return null;
  }
}

/**
 * Emails members who have been quiet for about a week, once per quiet stretch.
 * Needs email_log (044) for dedupe; without it, nothing is sent.
 */
export async function sendQuietReminders(): Promise<{
  checked: number;
  due: number;
  sent: number;
  skipped: string | null;
}> {
  if (!(await emailLogAvailable()))
    return { checked: 0, due: 0, sent: 0, skipped: 'email_log table is missing (run 044)' };

  const users: Array<{ id: string; createdAt: string | null; lastSignIn: string | null }> = [];
  for (let page = 1; page <= 10; page += 1) {
    const { data, error } = await supabaseServer.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) break;
    for (const user of data.users) {
      if (!user.email) continue;
      users.push({
        id: user.id,
        createdAt: user.created_at ?? null,
        lastSignIn: user.last_sign_in_at ?? null,
      });
    }
    if (data.users.length < 1000) break;
  }

  const staff = await staffIds();
  const now = Date.now();
  const members = users.filter(
    (user) =>
      !staff.has(user.id) &&
      user.createdAt &&
      now - Date.parse(user.createdAt) > QUIET_AFTER_DAYS * DAY
  );
  const activity = await latestActivity(members.map((user) => user.id));

  const due = members
    .map((user) => ({
      ...user,
      lastActive: later(activity.get(user.id) ?? null, user.lastSignIn) ?? user.createdAt,
    }))
    .filter((user) => {
      if (!user.lastActive) return false;
      const quietFor = now - Date.parse(user.lastActive);
      return quietFor >= QUIET_AFTER_DAYS * DAY && quietFor < GIVE_UP_AFTER_DAYS * DAY;
    })
    .slice(0, MAX_SENDS_PER_RUN);

  const moduleResult = due.length > 0 ? await loadModules() : null;
  const modules = moduleResult && !('missing' in moduleResult) ? moduleResult.modules : [];

  let sent = 0;
  for (const user of due) {
    const result = await sendMemberEmail({
      userId: user.id,
      kind: 'reminder',
      dedupeKey: `reminder:${user.id}:${String(user.lastActive).slice(0, 10)}`,
      build: async ({ name, appUrl }) => {
        const next = await nextStepFor(user.id, modules);
        return reminderEmail({
          name,
          appUrl,
          next: next ? { ...next, href: `${appUrl}${next.href}` } : null,
        });
      },
    });
    if (result === 'sent') sent += 1;
  }

  return { checked: members.length, due: due.length, sent, skipped: null };
}
