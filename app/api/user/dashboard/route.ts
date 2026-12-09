import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { createUserClient, supabaseServer } from '@/lib/supabaseClient';
import { requireUser } from '@/lib/adminAuth';
import { buildHomeActivity, buildHomeTutorial, nextLessonHomeNext, pickHomeNext } from '@/lib/home';
import { buildHomeDiaryStats } from '@/lib/diaryStats';
import { practiceTimeFromUser, homeCheckInFromUser } from '@/lib/userSettings';
import { buildGentlePresence } from '@/lib/gentlePresence';
import { pinnedFromUserMetadata } from '@/lib/pinnedPractices';
import { toDateKey } from '@/lib/dateKey';
import {
  appendPresenceDay,
  buildCheckInWeek,
  homeCheckInDayFromUser,
  presenceDaysFromUserMetadata,
} from '@/lib/homeCheckIn';
import { canOpenModule, cookiesFromRequest } from '@/lib/billing/access';
import { loadModules, withUserCompletions } from '@/lib/modules';

/**
 * GET — next step for Home, plus intake progress.
 */
export async function GET(request: NextRequest) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const userId = userResult.user.id;
  const db = createUserClient(request);

  try {
    const [progressRes, submissionsRes, diaryRes] = await Promise.all([
      db
        .from('user_progress')
        .select('intake_completed, presenting_concern')
        .eq('user_id', userId)
        .maybeSingle(),
      db
        .from('assessment_submissions')
        .select('id, created_at, assessment_id, assessments(slug, title)')
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
      db
        .from('diary_entries')
        .select('entry_date, mood, created_at')
        .eq('user_id', userId)
        .order('entry_date', { ascending: false })
        .limit(120),
    ]);

    const submissions = submissionsRes.error ? [] : (submissionsRes.data ?? []);
    const intakeCompleted = Boolean(progressRes.data?.intake_completed);

    const activityRows = submissions.map((row) => {
      const nested = row.assessments as { slug?: string; title?: string } | { slug?: string; title?: string }[] | null;
      const meta = Array.isArray(nested) ? nested[0] : nested;
      return {
        id: row.id as string,
        slug: meta?.slug || '',
        title: meta?.title || 'Questionnaire',
        created_at: row.created_at as string,
      };
    }).filter((row) => row.slug && row.slug !== 'program-readiness');

    const diaryEntries = diaryRes.error ? [] : (diaryRes.data ?? []);
    const diaryStats = buildHomeDiaryStats(diaryEntries);

    const tutorial = buildHomeTutorial({
      intakeCompleted,
      assessmentsCompleted: submissions.length,
      diaryCount: diaryStats.totalEntries,
    });

    const userMeta = (userResult.user.user_metadata ?? {}) as Record<string, unknown>;
    const today = toDateKey(new Date());
    let openDays = presenceDaysFromUserMetadata(userMeta);
    if (!openDays.includes(today)) {
      openDays = appendPresenceDay(openDays, today);
      const { error: presenceError } = await supabaseServer.auth.admin.updateUserById(userId, {
        user_metadata: { ...userMeta, presence_days: openDays },
      });
      if (presenceError) console.error('[api/user/dashboard] presence day:', presenceError);
    }
    const signedInAt = userResult.user.last_sign_in_at;
    const signInDay = signedInAt ? toDateKey(new Date(signedInAt)) : null;
    const gentlePresence = buildGentlePresence({
      diaryEntryDates: diaryEntries.map((row: { entry_date: string }) => row.entry_date),
      activityTimestamps: activityRows.map((row) => row.created_at),
      extraDates: openDays,
      openDates: signInDay ? [...openDays, signInDay] : openDays,
    });
    const pins = pinnedFromUserMetadata(userMeta);
    const checkInWeek = homeCheckInFromUser(userResult.user)
      ? buildCheckInWeek(userMeta)
      : [];
    const checkIn = homeCheckInDayFromUser(userResult.user);
    let modules: Array<{
      id: string;
      slug: string;
      title: string;
      description: string | null;
      displayOrder: number;
      access: 'open' | 'locked';
      lessons: Array<{
        id: string;
        position: number;
        title: string;
        description: string | null;
        kind: string;
        href: string;
        completedAt: string | null;
      }>;
    }> = [];
    try {
      const loaded = await loadModules();
      if ('modules' in loaded) {
        const withProgress = await withUserCompletions(loaded.modules, userId);
        const cookies = cookiesFromRequest(request);
        const withAccess = await Promise.all(
          withProgress.map(async (module) => {
            const access = await canOpenModule(userId, module.slug, cookies);
            return { ...module, access: access.open ? ('open' as const) : ('locked' as const) };
          })
        );
        modules = withAccess.map((module) => ({
          id: module.id,
          slug: module.slug,
          title: module.title,
          description: module.description,
          displayOrder: module.displayOrder,
          access: module.access,
          lessons: module.lessons.map((lesson) => ({
            id: lesson.id,
            position: lesson.position,
            title: lesson.title,
            description: lesson.description,
            kind: lesson.kind,
            href: lesson.href,
            completedAt: lesson.completedAt,
          })),
        }));
      }
    } catch (moduleErr) {
      console.error('[api/user/dashboard] modules:', moduleErr);
    }

    const presentingConcern =
      typeof progressRes.data?.presenting_concern === 'string'
        ? progressRes.data.presenting_concern
        : null;
    const next = pickHomeNext({
      intakeCompleted,
      nextLesson: nextLessonHomeNext(modules, { presentingConcern }),
      practiceTime: practiceTimeFromUser(userResult.user) || null,
    });
    const activity = buildHomeActivity({
      submissions: activityRows,
      excludeHref: next.kind === 'assessment' ? next.href : null,
    });

    return NextResponse.json(
      {
        progress: progressRes.data ?? null,
        next,
        activity,
        tutorial,
        diaryStats,
        gentlePresence,
        pins,
        checkInWeek,
        checkIn,
        modules,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('[api/user/dashboard] GET error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
