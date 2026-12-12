import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/adminAuth';
import { apiError } from '@/lib/apiError';
import { moduleEarnedAt } from '@/lib/certificates';
import { loadModules, withUserCompletions } from '@/lib/modules';
import { supabaseServer } from '@/lib/supabaseClient';

export type JourneyKind = 'joined' | 'chapter' | 'module' | 'reflection' | 'result' | 'journal' | 'message';

export type JourneyItem = {
  id: string;
  kind: JourneyKind;
  title: string;
  detail: string;
  at: string;
  href: string | null;
};

export type JourneySummary = {
  chapters: number;
  modules: number;
  reflections: number;
  results: number;
  journal: number;
  daysSinceJoined: number | null;
};

const LIMIT = 200;

function relation(value: unknown): Record<string, unknown> | null {
  const row = Array.isArray(value) ? value[0] : value;
  return row && typeof row === 'object' ? (row as Record<string, unknown>) : null;
}

export async function GET(request: NextRequest) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const userId = userResult.user.id;
    const [moduleResult, reflections, submissions, diary, support] = await Promise.all([
      loadModules(),
      supabaseServer
        .from('reflection_sessions')
        .select('id, theme_snapshot, source_domain, ratings, updated_at')
        .eq('user_id', userId)
        .eq('status', 'COMPLETED')
        .order('updated_at', { ascending: false })
        .limit(LIMIT),
      supabaseServer
        .from('assessment_submissions')
        .select('id, created_at, result, assessments ( slug, title )')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(LIMIT),
      supabaseServer
        .from('diary_entries')
        .select('id, title, entry_date, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(LIMIT),
      supabaseServer
        .from('support_messages')
        .select('id, message, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50),
    ]);

    const items: JourneyItem[] = [];
    let chapters = 0;
    let modulesFinished = 0;

    const modules = 'missing' in moduleResult ? [] : await withUserCompletions(moduleResult.modules, userId);
    for (const course of modules) {
      for (const lesson of course.lessons) {
        if (!lesson.completedAt) continue;
        chapters += 1;
        items.push({
          id: `chapter-${lesson.id}`,
          kind: 'chapter',
          title: lesson.title,
          detail: `${course.title} · Chapter ${lesson.position}`,
          at: lesson.completedAt,
          href: lesson.href,
        });
      }
      const earnedAt = moduleEarnedAt(course.lessons);
      if (earnedAt) {
        modulesFinished += 1;
        items.push({
          id: `module-${course.id}`,
          kind: 'module',
          title: `Finished ${course.title}`,
          detail: 'Module complete · certificate earned',
          at: earnedAt,
          href: `/modules/${course.slug}/certificate`,
        });
      }
    }

    for (const row of reflections.error ? [] : (reflections.data ?? [])) {
      const ratings = Array.isArray(row.ratings) ? (row.ratings as number[]) : [];
      const shift =
        ratings.length > 1 ? ` · frustration ${ratings[0]} to ${ratings[ratings.length - 1]}` : '';
      items.push({
        id: `reflection-${row.id}`,
        kind: 'reflection',
        title: `Reflection: ${row.theme_snapshot || 'Guided QHRT Reflection'}`,
        detail: `${row.source_domain === 'LIFE_TRANSITIONS' ? 'Life Transitions' : 'Sleep'}${shift}`,
        at: String(row.updated_at),
        href: '/profile?tab=reflections',
      });
    }

    for (const row of submissions.error ? [] : (submissions.data ?? [])) {
      const meta = relation(row.assessments);
      const result = row.result as { outcomes?: { label?: string }[] } | null;
      const outcome = result?.outcomes?.[0]?.label;
      items.push({
        id: `result-${row.id}`,
        kind: 'result',
        title: String(meta?.title ?? 'Questionnaire'),
        detail: outcome ? `Result: ${outcome}` : 'Check-in completed',
        at: String(row.created_at),
        href: typeof meta?.slug === 'string' && meta.slug ? `/assessments/${meta.slug}` : null,
      });
    }

    for (const row of diary.error ? [] : (diary.data ?? [])) {
      items.push({
        id: `journal-${row.id}`,
        kind: 'journal',
        title: row.title?.trim() || 'Journal entry',
        detail: 'Journal',
        at: String(row.created_at ?? `${row.entry_date}T12:00:00`),
        href: '/journal',
      });
    }

    for (const row of support.error ? [] : (support.data ?? [])) {
      const firstLine = String(row.message ?? '').split('\n')[0]?.slice(0, 80) ?? '';
      items.push({
        id: `message-${row.id}`,
        kind: 'message',
        title: 'Wrote to the QHRT team',
        detail: firstLine,
        at: String(row.created_at),
        href: `/profile?tab=inbox&thread=${row.id}`,
      });
    }

    const joinedAt = userResult.user.created_at;
    if (joinedAt) {
      items.push({
        id: 'joined',
        kind: 'joined',
        title: 'Joined QHRT',
        detail: 'Your journey started here',
        at: joinedAt,
        href: null,
      });
    }

    items.sort((a, b) => b.at.localeCompare(a.at));

    const summary: JourneySummary = {
      chapters,
      modules: modulesFinished,
      reflections: reflections.error ? 0 : (reflections.data ?? []).length,
      results: submissions.error ? 0 : (submissions.data ?? []).length,
      journal: diary.error ? 0 : (diary.data ?? []).length,
      daysSinceJoined: joinedAt ? Math.max(0, Math.floor((Date.now() - Date.parse(joinedAt)) / 86_400_000)) : null,
    };

    return NextResponse.json(
      { items: items.slice(0, LIMIT), summary },
      { headers: { 'cache-control': 'private, no-store' } }
    );
  } catch (err) {
    return apiError(err, '[api/user/journey] GET');
  }
}
