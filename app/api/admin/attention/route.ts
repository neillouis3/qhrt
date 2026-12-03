import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { readAdmin } from '@/lib/adminAccess';
import { supabaseServer } from '@/lib/supabaseClient';
import { fullNameFromUser } from '@/lib/userName';

const WEEK = 7 * 24 * 60 * 60 * 1000;
const MONTH = 30 * 24 * 60 * 60 * 1000;
const HIGH_STRESS = 7;

type Person = { id: string; name: string; email: string };
type QueueItem = Person & { reason: string; priority: number };

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function time(value: unknown): number | null {
  if (typeof value !== 'string' || !value) return null;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

function recent(value: unknown, windowMs: number, now: number): boolean {
  const parsed = time(value);
  return parsed != null && now - parsed <= windowMs;
}

function stale(value: unknown, windowMs: number, now: number): boolean {
  const parsed = time(value);
  return parsed != null && now - parsed >= windowMs;
}

export async function GET(request: NextRequest) {
  const actor = await readAdmin(request);
  if (actor instanceof NextResponse) return actor;

  const now = Date.now();
  const [usersResult, rolesResult, progressResult, entitlementsResult, lessonsResult, completionsResult, reflectionsResult, readinessResult, diaryResult, submissionsResult] =
    await Promise.all([
      supabaseServer.auth.admin.listUsers({ perPage: 1000 }),
      supabaseServer.from('user_roles').select('user_id, role'),
      supabaseServer.from('user_progress').select('user_id, stress_before, intake_completed, sessions_completed, last_session_date, intake_date'),
      supabaseServer.from('billing_entitlements').select('user_id, offer_key, source, expires_at'),
      supabaseServer.from('module_lessons').select('id, module_id, is_active'),
      supabaseServer.from('module_lesson_completions').select('user_id, lesson_id, completed_at'),
      supabaseServer.from('reflection_sessions').select('user_id, status, updated_at'),
      supabaseServer.from('readiness_attempts').select('user_id, assessment_status, last_saved_at'),
      supabaseServer.from('diary_entries').select('user_id, created_at'),
      supabaseServer.from('assessment_submissions').select('user_id, created_at'),
    ]);

  const admins = new Set(
    (rolesResult.data ?? [])
      .filter((row) => row.role === 'admin')
      .map((row) => text(row.user_id))
      .filter(Boolean)
  );

  const progress = new Map((progressResult.data ?? []).map((row) => [text(row.user_id), row]));
  const lessonsByModule = new Map<string, { id: string; active: boolean }[]>();
  for (const lesson of lessonsResult.data ?? []) {
    const moduleId = text(lesson.module_id);
    const id = text(lesson.id);
    if (!moduleId || !id) continue;
    const list = lessonsByModule.get(moduleId) ?? [];
    list.push({ id, active: lesson.is_active !== false });
    lessonsByModule.set(moduleId, list);
  }
  const lessonModule = new Map<string, string>();
  for (const [moduleId, lessons] of lessonsByModule) {
    for (const lesson of lessons) lessonModule.set(lesson.id, moduleId);
  }

  const completions = new Map<string, { lessonId: string; at: number }[]>();
  for (const row of completionsResult.data ?? []) {
    const userId = text(row.user_id);
    const at = time(row.completed_at);
    const lessonId = text(row.lesson_id);
    if (!userId || at == null || !lessonId) continue;
    const list = completions.get(userId) ?? [];
    list.push({ lessonId, at });
    completions.set(userId, list);
  }

  const paid = new Set<string>();
  for (const row of entitlementsResult.error ? [] : entitlementsResult.data ?? []) {
    const userId = text(row.user_id);
    const source = text(row.source);
    const expires = time(row.expires_at);
    if (!userId) continue;
    if (expires != null && expires <= now) continue;
    if (source === 'stripe' || source === 'helcim') paid.add(userId);
  }

  const openReflection = new Set<string>();
  for (const row of reflectionsResult.error ? [] : reflectionsResult.data ?? []) {
    if (text(row.status) === 'ACTIVE' && stale(row.updated_at, WEEK, now)) openReflection.add(text(row.user_id));
  }
  const openReadiness = new Set<string>();
  for (const row of readinessResult.error ? [] : readinessResult.data ?? []) {
    const status = text(row.assessment_status);
    if ((status === 'IN_PROGRESS' || status === 'PAUSED') && stale(row.last_saved_at, WEEK, now)) {
      openReadiness.add(text(row.user_id));
    }
  }

  const recentDiary = new Set<string>();
  for (const row of diaryResult.error ? [] : diaryResult.data ?? []) {
    if (recent(row.created_at, WEEK, now)) recentDiary.add(text(row.user_id));
  }
  const recentSubmission = new Map<string, number>();
  for (const row of submissionsResult.error ? [] : submissionsResult.data ?? []) {
    const userId = text(row.user_id);
    const at = time(row.created_at);
    if (!userId || at == null) continue;
    recentSubmission.set(userId, Math.max(recentSubmission.get(userId) ?? 0, at));
  }

  const showedUp: Person[] = [];
  const finished: Person[] = [];
  const queue: QueueItem[] = [];

  for (const account of usersResult.data?.users ?? []) {
    if (admins.has(account.id)) continue;
    const email = account.email ?? '';
    const person: Person = {
      id: account.id,
      name: fullNameFromUser(account, email) || email || 'Account',
      email,
    };
    const row = progress.get(account.id);
    const done = completions.get(account.id) ?? [];
    const newestLesson = done.reduce((max, item) => Math.max(max, item.at), 0);
    const signedIn = time(account.last_sign_in_at);
    const created = time(account.created_at);
    const stress = typeof row?.stress_before === 'number' ? row.stress_before : null;
    const sessions = typeof row?.sessions_completed === 'number' ? row.sessions_completed : 0;

    if ((signedIn != null && now - signedIn <= WEEK) || newestLesson > now - WEEK || recentDiary.has(account.id)) {
      showedUp.push(person);
    }
    if (newestLesson > now - MONTH || (recentSubmission.get(account.id) ?? 0) > now - MONTH) {
      finished.push(person);
    }

    const DAY = 24 * 60 * 60 * 1000;
    const daysSince = (ms: number | null) => (ms == null ? null : Math.max(1, Math.floor((now - ms) / DAY)));

    const plural = (n: number) => `${n} day${n === 1 ? '' : 's'}`;

    let picked: { reason: string; priority: number } | null = null;
    if (paid.has(account.id) && done.length === 0 && sessions === 0) {
      picked = { reason: 'Paid for a package but has not started any lesson.', priority: 1 };
    } else if (stress != null && stress >= HIGH_STRESS && done.length === 0 && !row?.last_session_date) {
      picked = {
        reason: `Rated stress ${stress} out of 10 at intake and has not had a session yet.`,
        priority: 2,
      };
    } else if (
      openReflection.has(account.id) ||
      openReadiness.has(account.id) ||
      stoppedMidway(done, lessonModule, lessonsByModule, now)
    ) {
      const gap = daysSince(newestLesson || signedIn);
      picked = {
        reason:
          gap != null
            ? `Left a lesson partway through, last active ${plural(gap)} ago, and has not come back.`
            : 'Left a lesson partway through and has not come back.',
        priority: 3,
      };
    } else if (
      signedIn != null &&
      created != null &&
      Math.abs(signedIn - created) <= DAY &&
      now - signedIn >= WEEK &&
      done.length === 0
    ) {
      const gap = daysSince(signedIn);
      picked = {
        reason:
          gap != null
            ? `Signed in once, ${plural(gap)} ago, and has not returned.`
            : 'Signed in once and has not returned.',
        priority: 4,
      };
    }
    if (picked) queue.push({ ...person, reason: picked.reason, priority: picked.priority });
  }

  const byName = (a: Person, b: Person) => a.name.localeCompare(b.name);
  showedUp.sort(byName);
  finished.sort(byName);
  queue.sort((a, b) => a.priority - b.priority || a.name.localeCompare(b.name));

  return NextResponse.json({
    queue,
    groups: [
      {
        id: 'showed-up',
        label: 'Showed up',
        detail: 'Signed in or did something in the last 7 days.',
        count: showedUp.length,
        people: showedUp.slice(0, 8),
      },
      {
        id: 'finished',
        label: 'Finished',
        detail: 'Finished a lesson or a questionnaire in the last 30 days.',
        count: finished.length,
        people: finished.slice(0, 8),
      },
      {
        id: 'stalled',
        label: 'Stalled',
        detail: 'Needs a look. Open the account from the queue.',
        count: queue.length,
        people: queue.slice(0, 8),
      },
    ],
  });
}

function stoppedMidway(
  done: { lessonId: string; at: number }[],
  lessonModule: Map<string, string>,
  lessonsByModule: Map<string, { id: string; active: boolean }[]>,
  now: number
): boolean {
  const byModule = new Map<string, number>();
  const finishedIds = new Set<string>();
  for (const item of done) {
    finishedIds.add(item.lessonId);
    const moduleId = lessonModule.get(item.lessonId);
    if (!moduleId) continue;
    byModule.set(moduleId, Math.max(byModule.get(moduleId) ?? 0, item.at));
  }
  for (const [moduleId, latest] of byModule) {
    if (now - latest < WEEK) continue;
    const active = (lessonsByModule.get(moduleId) ?? []).filter((lesson) => lesson.active);
    if (active.length < 2) continue;
    const finishedActive = active.filter((lesson) => finishedIds.has(lesson.id)).length;
    if (finishedActive > 0 && finishedActive < active.length) return true;
  }
  return false;
}
