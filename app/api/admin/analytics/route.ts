/**
 * Admin Analytics API
 * Extended stats for the admin dashboard — user engagement, ratings, stress trends, etc.
 */

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { supabaseServer } from '@/lib/supabaseClient';
import { requireAdmin } from '@/lib/adminAuth';
import { wordCount } from '@/lib/diaryThemes';
import { HOME_CHECK_IN_DIARY_TITLE } from '@/lib/homeCheckIn';
import { DIARY_MOODS } from '@/lib/types/diary';

// ---------------------------------------------------------------------------
// Helper: build a date range array (ISO date strings)
// ---------------------------------------------------------------------------

function getDateRange(days: number): string[] {
  const dates: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}

function eventDay(value: string): string {
  const head = value.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(head) && value.length === 10) return head;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().slice(0, 10);
}

function countSeries(dates: string[], days: string[]): Array<{ date: string; count: number }> {
  const counts = new Map<string, number>();
  for (const day of days) {
    if (!day) continue;
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  return dates.map((date) => ({ date, count: counts.get(date) ?? 0 }));
}

// ---------------------------------------------------------------------------
// GET — full analytics payload
// ---------------------------------------------------------------------------

export async function GET(request: NextRequest) {
  const authCheck = await requireAdmin(request);
  if (authCheck) return authCheck;

  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    // ---- Parallelise ALL independent queries --------------------------------
    // First, get all admin user IDs to exclude them from stats
    const { data: adminUsers } = await supabaseServer
      .from('user_roles')
      .select('user_id')
      .eq('role', 'admin');

    const adminUserIds = new Set(adminUsers?.map((u: { user_id: string }) => u.user_id) ?? []);

    // Helper to filter out admin rows from user_progress data
    const excludeAdmins = <T extends Record<string, unknown>>(rows: T[]): T[] =>
      rows.filter((r) => !adminUserIds.has(r['user_id'] as string));

    // Fetch ALL auth users via admin API (same pattern as /api/admin/users)
    // This gives us created_at which lives in auth.users, not user_roles
    const { data: allAuthUsersData } = await supabaseServer.auth.admin.listUsers({
      perPage: 1000,
    });
    const allAuthUsers = allAuthUsersData?.users ?? [];

    // Build a role lookup so we can filter out admins from auth users
    const { data: allRoles } = await supabaseServer.from('user_roles').select('user_id, role');
    const roleMap: Record<string, string> = {};
    for (const r of allRoles ?? []) {
      roleMap[r.user_id as string] = r.role as string;
    }

    // Filter auth users: exclude admins
    const nonAdminAuthUsers = allAuthUsers.filter(
      (u: { id: string; created_at?: string }) => roleMap[u.id] !== 'admin'
    );

    const [
      sessions30d,
      moodLogs30d,
      ratingsData,
      stressData,
      activeUsers7d,
      activeUsers30d,
      intakeCompleted,
      sessionsCompleted,
    ] = await Promise.all([
      // Sessions completed per day (last 30 days) — filter admins client-side
      (async () => {
        const { data, error } = await supabaseServer
          .from('user_progress')
          .select('user_id, last_session_date, sessions_completed')
          .not('last_session_date', 'is', null)
          .gte('last_session_date', thirtyDaysAgo.toISOString());
        return error ? [] : excludeAdmins(data);
      })(),

      // Mood logs (last 30 days) — filter admins client-side
      (async () => {
        try {
          const { data, error } = await supabaseServer
            .from('mood_logs')
            .select('mood_score, logged_at, user_id')
            .gte('logged_at', thirtyDaysAgo.toISOString())
            .order('logged_at', { ascending: true });
          if (error || !data) return null;
          return excludeAdmins(data);
        } catch {
          return null;
        }
      })(),

      // Session ratings distribution — filter admins client-side
      (async () => {
        try {
          const { data, error } = await supabaseServer
            .from('session_ratings')
            .select('rating, user_id')
            .not('rating', 'is', null);
          if (error || !data) return null;
          return excludeAdmins(data);
        } catch {
          return null;
        }
      })(),

      // Stress metrics (avg before/after per user) — filter admins client-side
      (async () => {
        const { data, error } = await supabaseServer
          .from('user_progress')
          .select('user_id, avg_stress_before, avg_stress_after')
          .not('avg_stress_before', 'is', null);
        if (error || !data) return [];
        return excludeAdmins(data);
      })(),

      // Active users last 7 days — filter admins client-side
      (async () => {
        try {
          const { data, error } = await supabaseServer
            .from('user_progress')
            .select('user_id')
            .gte('last_session_date', sevenDaysAgo.toISOString());
          if (error || !data) return 0;
          return excludeAdmins(data).length;
        } catch {
          return 0;
        }
      })(),

      // Active users last 30 days — filter admins client-side
      (async () => {
        try {
          const { data, error } = await supabaseServer
            .from('user_progress')
            .select('user_id')
            .gte('last_session_date', thirtyDaysAgo.toISOString());
          if (error || !data) return 0;
          return excludeAdmins(data).length;
        } catch {
          return 0;
        }
      })(),

      // Intake completed — filter admins client-side
      (async () => {
        const { data, error } = await supabaseServer
          .from('user_progress')
          .select('user_id')
          .eq('intake_completed', true);
        if (error || !data) return 0;
        return excludeAdmins(data).length;
      })(),

      // Total sessions completed (sum) — filter admins client-side
      (async () => {
        const { data, error } = await supabaseServer
          .from('user_progress')
          .select('user_id, sessions_completed')
          .not('sessions_completed', 'is', null);
        if (error || !data) return 0;
        const filtered = excludeAdmins(data) as Array<{
          user_id: string;
          sessions_completed: number;
        }>;
        return filtered.reduce((sum, r) => sum + (r.sessions_completed ?? 0), 0);
      })(),
    ]);

    // Flatten results from async wrappers
    const sessions30dFlat = sessions30d as Array<{
      user_id: string;
      last_session_date: string;
      sessions_completed: number;
    }>;
    const stressDataFlat = stressData as Array<{
      user_id: string;
      avg_stress_before: number | null;
      avg_stress_after: number | null;
    }>;

    // ---- Process signups per day (from auth.users.created_at) ---------------
    const signupDates = getDateRange(30);
    const signupsByDay = signupDates.map((date) => {
      const count = nonAdminAuthUsers.filter((u: { id: string; created_at?: string }) => {
        if (!u.created_at) return false;
        const userDate = new Date(u.created_at).toISOString().slice(0, 10);
        return userDate === date;
      }).length;
      return { date, count };
    });

    // ---- Process sessions per day ------------------------------------------
    const sessionDates = getDateRange(30);
    const sessionsByDay = sessionDates.map((date) => {
      const count = sessions30dFlat.filter(
        (r: { last_session_date: string }) =>
          new Date(r.last_session_date).toISOString().slice(0, 10) === date
      ).length;
      return { date, count };
    });

    // ---- Process mood trend (daily avg over 30 days) -----------------------
    const moodByDay = (() => {
      if (!moodLogs30d || !Array.isArray(moodLogs30d)) return null;
      const grouped: Record<string, number[]> = {};
      for (const row of moodLogs30d as Array<{ mood_score: number; logged_at: string }>) {
        const date = new Date(row.logged_at).toISOString().slice(0, 10);
        if (!grouped[date]) grouped[date] = [];
        grouped[date].push(row.mood_score as number);
      }
      return signupDates.map((date) => {
        const scores = grouped[date] ?? [];
        const avg = scores.length
          ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) / 100
          : null;
        return { date, avg_mood: avg };
      });
    })();

    // ---- Process ratings distribution --------------------------------------
    const ratingDistribution = (() => {
      if (!ratingsData || !Array.isArray(ratingsData)) return null;
      const typedRatings = ratingsData as Array<{ rating: number; user_id: string }>;
      const dist: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      let total = 0;
      for (const row of typedRatings) {
        const r = Math.round(row.rating);
        if (r >= 1 && r <= 5) {
          dist[r] = (dist[r] ?? 0) + 1;
          total++;
        }
      }
      if (total === 0) return null;
      const avgRating = typedRatings.reduce((sum, r) => sum + r.rating, 0) / typedRatings.length;
      return { distribution: dist, total, avgRating: Math.round(avgRating * 100) / 100 };
    })();

    // ---- Process stress reduction ------------------------------------------
    const stressReduction = (() => {
      if (!stressDataFlat.length) return null;
      const valid = stressDataFlat.filter(
        (r: { avg_stress_before: number | null; avg_stress_after: number | null }) =>
          r.avg_stress_before != null && r.avg_stress_after != null
      );
      if (!valid.length) return null;
      const avgBefore =
        valid.reduce((sum, r) => sum + (r.avg_stress_before as number), 0) / valid.length;
      const avgAfter =
        valid.reduce((sum, r) => sum + (r.avg_stress_after as number), 0) / valid.length;
      const reductionPercent = Math.round(((avgBefore - avgAfter) / avgBefore) * 10000) / 100;
      return {
        avgBefore: Math.round(avgBefore * 100) / 100,
        avgAfter: Math.round(avgAfter * 100) / 100,
        reductionPercent,
        userCount: valid.length,
      };
    })();

    // ---- Total sessions sum (already computed as a number) ------------------
    const totalSessionsSum = sessionsCompleted as number;

    const since = thirtyDaysAgo.toISOString().slice(0, 10);
    const sinceIso = thirtyDaysAgo.toISOString();
    const [diaryResult, lessonResult, questionnaireResult, reflectionResult, completionResult, certificateResult, moduleResult, lessonCatalogResult, readinessResult, entitlementResult, progressResult] =
      await Promise.all([
      supabaseServer
        .from('diary_entries')
        .select('user_id, entry_date, title, body, mood')
        .gte('entry_date', since),
      supabaseServer
        .from('module_lesson_completions')
        .select('user_id, lesson_id, completed_at')
        .gte('completed_at', sinceIso),
      supabaseServer
        .from('assessment_submissions')
        .select('user_id, created_at')
        .gte('created_at', sinceIso),
      supabaseServer
        .from('reflection_sessions')
        .select('user_id, status, created_at, updated_at')
        .or(`created_at.gte.${sinceIso},updated_at.gte.${sinceIso}`),
      supabaseServer
        .from('module_completions')
        .select('user_id, module_id, completed_at')
        .gte('completed_at', sinceIso),
      supabaseServer
        .from('module_certificates')
        .select('user_id, module_id, earned_at')
        .gte('earned_at', sinceIso),
      supabaseServer.from('learning_modules').select('id, title, display_order, is_active'),
      supabaseServer.from('module_lessons').select('id, module_id'),
      supabaseServer
        .from('readiness_checks')
        .select('user_id, created_at')
        .gte('created_at', sinceIso),
      supabaseServer.from('billing_entitlements').select('user_id, granted_at, expires_at'),
      supabaseServer.from('user_progress').select('user_id, intake_completed, intake_date'),
    ]);

    type DiaryRow = {
      user_id: string;
      entry_date: string;
      title: string | null;
      body: string | null;
      mood: number | null;
    };
    const diaryRows = ((diaryResult.error ? [] : diaryResult.data) ?? []).filter(
      (row) => !adminUserIds.has((row as DiaryRow).user_id)
    ) as DiaryRow[];
    const notes = diaryRows.filter((entry) => entry.title !== HOME_CHECK_IN_DIARY_TITLE);
    const checkInRows = diaryRows.filter((entry) => entry.title === HOME_CHECK_IN_DIARY_TITLE);
    const lessonRows = ((lessonResult.error ? [] : lessonResult.data) ?? []).filter(
      (row) => !adminUserIds.has((row as { user_id: string }).user_id)
    ) as Array<{ user_id: string; lesson_id: string; completed_at: string }>;
    const questionnaireRows = ((questionnaireResult.error ? [] : questionnaireResult.data) ?? []).filter(
      (row) => !adminUserIds.has((row as { user_id: string }).user_id)
    ) as Array<{ user_id: string; created_at: string }>;
    const reflectionRows = ((reflectionResult.error ? [] : reflectionResult.data) ?? []).filter(
      (row) => !adminUserIds.has((row as { user_id: string }).user_id)
    ) as Array<{ user_id: string; status: string; created_at: string; updated_at: string }>;

    const dayKey = (value: string) => new Date(value).toISOString().slice(0, 10);
    const countByDay = (dates: string[]) => {
      const counts = new Map<string, number>();
      for (const date of dates) counts.set(date, (counts.get(date) ?? 0) + 1);
      return signupDates.map((date) => ({ date, count: counts.get(date) ?? 0 }));
    };
    const notesByDay = countByDay(notes.map((row) => String(row.entry_date).slice(0, 10)));
    const lessonsByDay = countByDay(lessonRows.map((row) => dayKey(row.completed_at)));
    const questionnairesByDay = countByDay(questionnaireRows.map((row) => dayKey(row.created_at)));
    const moodScores = new Map<string, number[]>();
    for (const row of notes) {
      if (row.mood == null || row.mood < 1 || row.mood > 5) continue;
      const date = String(row.entry_date).slice(0, 10);
      const scores = moodScores.get(date) ?? [];
      scores.push(row.mood);
      moodScores.set(date, scores);
    }
    const journalMoodByDay = signupDates.map((date) => {
      const scores = moodScores.get(date) ?? [];
      const avg = scores.length
        ? Math.round((scores.reduce((sum, score) => sum + score, 0) / scores.length) * 100) / 100
        : null;
      return { date, avg };
    });

    const windowFor = (days: number) => {
      const start = signupDates[signupDates.length - days] ?? since;
      const inRange = (date: string) => date >= start;
      const rangedNotes = notes.filter((row) => inRange(String(row.entry_date).slice(0, 10)));
      const moods = rangedNotes.map((row) => row.mood).filter((mood): mood is number => mood != null && mood >= 1 && mood <= 5);
      return {
        notes: rangedNotes.length,
        writers: new Set(rangedNotes.map((row) => row.user_id)).size,
        words: rangedNotes.reduce((sum, row) => sum + wordCount(row.body ?? ''), 0),
        lessons: lessonRows.filter((row) => inRange(dayKey(row.completed_at))).length,
        questionnaires: questionnaireRows.filter((row) => inRange(dayKey(row.created_at))).length,
        reflections: reflectionRows.filter((row) => inRange(dayKey(row.created_at))).length,
        avgMood: moods.length
          ? Math.round((moods.reduce((sum, mood) => sum + mood, 0) / moods.length) * 10) / 10
          : null,
        moodMix: DIARY_MOODS.map((item) => ({
          label: item.label,
          count: moods.filter((mood) => mood === item.value).length,
        })),
      };
    };
    const practice = {
      days7: windowFor(7),
      days30: windowFor(30),
      notesByDay,
      lessonsByDay,
      questionnairesByDay,
      moodByDay: journalMoodByDay,
    };

    const member = (() => {
      type Touch = { userId: string; date: string };
      const keep = (userId: string) => !adminUserIds.has(userId);
      const asTouch = (userId: string, raw: string): Touch | null => {
        if (!keep(userId)) return null;
        const date = eventDay(raw);
        return date ? { userId, date } : null;
      };
      const touches = (rows: Array<{ userId: string; date: string } | null>) =>
        rows.filter((row): row is Touch => row != null);

      const checkins = touches(checkInRows.map((row) => asTouch(row.user_id, String(row.entry_date))));
      const journal = touches(notes.map((row) => asTouch(row.user_id, String(row.entry_date))));
      const lessons = touches(lessonRows.map((row) => asTouch(row.user_id, row.completed_at)));
      const questionnaires = touches(questionnaireRows.map((row) => asTouch(row.user_id, row.created_at)));
      const reflectionStarts = touches(
        reflectionRows.map((row) => asTouch(row.user_id, row.created_at))
      );
      const reflectionFinishes = touches(
        reflectionRows
          .filter((row) => row.status === 'COMPLETED')
          .map((row) => asTouch(row.user_id, row.updated_at))
      );
      const completions = ((completionResult.error ? [] : completionResult.data) ?? []).flatMap((row) => {
        const typed = row as { user_id: string; module_id: string; completed_at: string };
        const touch = asTouch(typed.user_id, typed.completed_at);
        return touch ? [{ ...touch, moduleId: typed.module_id }] : [];
      });
      const certificates = ((certificateResult.error ? [] : certificateResult.data) ?? []).flatMap((row) => {
        const typed = row as { user_id: string; module_id: string; earned_at: string };
        const touch = asTouch(typed.user_id, typed.earned_at);
        return touch ? [{ ...touch, moduleId: typed.module_id }] : [];
      });
      const readiness = readinessResult.error
        ? null
        : touches(
            ((readinessResult.data ?? []) as Array<{ user_id: string; created_at: string }>).map((row) =>
              asTouch(row.user_id, row.created_at)
            )
          );
      const entitlements = ((entitlementResult.error ? [] : entitlementResult.data) ?? []).filter((row) =>
        keep((row as { user_id: string }).user_id)
      ) as Array<{ user_id: string; granted_at: string; expires_at: string | null }>;
      const progress = ((progressResult.error ? [] : progressResult.data) ?? []).filter((row) =>
        keep((row as { user_id: string }).user_id)
      ) as Array<{ user_id: string; intake_completed: boolean; intake_date: string | null }>;

      const catalog = ((moduleResult.error ? [] : moduleResult.data) ?? []) as Array<{
        id: string;
        title: string;
        display_order: number;
        is_active: boolean;
      }>;
      const lessonModule = new Map<string, string>();
      for (const row of (lessonCatalogResult.error ? [] : lessonCatalogResult.data) ?? []) {
        const typed = row as { id: string; module_id: string };
        lessonModule.set(typed.id, typed.module_id);
      }
      const lessonAttributed = lessonRows.flatMap((row) => {
        const touch = asTouch(row.user_id, row.completed_at);
        const moduleId = lessonModule.get(row.lesson_id);
        return touch && moduleId ? [{ ...touch, moduleId }] : [];
      });

      const seriesFor = (rows: Touch[]) => countSeries(signupDates, rows.map((row) => row.date));
      const checkinSeries = seriesFor(checkins);
      const journalSeries = seriesFor(journal);
      const lessonSeries = seriesFor(lessons);
      const moduleSeries = completionResult.error ? null : seriesFor(completions);
      const certificateSeries = certificateResult.error ? null : seriesFor(certificates);
      const reflectionSeries = seriesFor(reflectionStarts);
      const questionnaireSeries = seriesFor(questionnaires);
      const readinessSeries = readiness ? seriesFor(readiness) : null;
      const parts = [
        checkinSeries,
        journalSeries,
        lessonSeries,
        moduleSeries,
        certificateSeries,
        reflectionSeries,
        questionnaireSeries,
        readinessSeries,
      ].filter((part): part is Array<{ date: string; count: number }> => part != null);
      const activity = signupDates.map((date, index) => ({
        date,
        count: parts.reduce((sum, part) => sum + (part[index]?.count ?? 0), 0),
      }));

      const now = Date.now();
      const accessNow = new Set(
        entitlements
          .filter((row) => {
            if (!row.expires_at) return true;
            const expires = Date.parse(row.expires_at);
            return !Number.isNaN(expires) && expires > now;
          })
          .map((row) => row.user_id)
      ).size;
      const grants = touches(entitlements.map((row) => asTouch(row.user_id, row.granted_at)));
      const intakeTouches = touches(
        progress
          .filter((row) => row.intake_completed && row.intake_date)
          .map((row) => asTouch(row.user_id, row.intake_date as string))
      );

      const windowForMembers = (start: string) => {
        const inRange = (row: Touch) => row.date >= start;
        const countOf = <T extends Touch>(rows: T[]) => rows.filter(inRange);
        const area = (key: 'checkins' | 'journal' | 'lessons' | 'modules' | 'certificates' | 'reflections' | 'questionnaires' | 'readiness', rows: Touch[] | null) => {
          if (!rows) return null;
          const matched = countOf(rows);
          return {
            key,
            count: matched.length,
            people: new Set(matched.map((row) => row.userId)).size,
          };
        };
        const areas = [
          area('checkins', checkins),
          area('journal', journal),
          area('lessons', lessons),
          area('modules', completionResult.error ? null : completions),
          area('certificates', certificateResult.error ? null : certificates),
          area('reflections', reflectionStarts),
          area('questionnaires', questionnaires),
          area('readiness', readiness),
        ].filter((item): item is NonNullable<typeof item> => item != null);

        const activeIds = new Set<string>();
        for (const item of [
          checkins,
          journal,
          lessons,
          completions,
          certificates,
          reflectionStarts,
          reflectionFinishes,
          questionnaires,
          readiness ?? [],
        ]) {
          for (const row of item) {
            if (inRange(row)) activeIds.add(row.userId);
          }
        }

        const started = countOf(reflectionStarts);
        const finished = countOf(reflectionFinishes);
        const reflectionPeople = new Set([...started, ...finished].map((row) => row.userId));

        const seenModules = new Set(catalog.filter((item) => item.is_active).map((item) => item.id));
        for (const row of [...countOf(lessonAttributed), ...countOf(completions), ...countOf(certificates)]) {
          seenModules.add(row.moduleId);
        }
        const modules = [...seenModules]
          .map((id) => {
            const meta = catalog.find((item) => item.id === id);
            const lessonHits = countOf(lessonAttributed).filter((row) => row.moduleId === id);
            const finishHits = countOf(completions).filter((row) => row.moduleId === id);
            const certificateHits = countOf(certificates).filter((row) => row.moduleId === id);
            return {
              id,
              title: meta?.title ?? 'Module',
              lessons: lessonHits.length,
              people: new Set([...lessonHits, ...finishHits, ...certificateHits].map((row) => row.userId)).size,
              finishes: finishHits.length,
              certificates: certificateHits.length,
              order: meta?.display_order ?? 999,
            };
          })
          .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))
          .map(({ order: _order, ...item }) => item);

        return {
          active: activeIds.size,
          signups: signupsByDay.filter((row) => row.date >= start).reduce((sum, row) => sum + row.count, 0),
          intake: countOf(intakeTouches).length,
          areas,
          modules,
          reflections: {
            started: started.length,
            finished: finished.length,
            people: reflectionPeople.size,
          },
          grants: countOf(grants).length,
        };
      };

      const start30 = signupDates[0] ?? since;
      const start7 = signupDates[signupDates.length - 7] ?? start30;
      return {
        members: nonAdminAuthUsers.length,
        intake: progressResult.error
          ? (intakeCompleted as number)
          : progress.filter((row) => row.intake_completed).length,
        accessNow,
        days7: windowForMembers(start7),
        days30: windowForMembers(start30),
        series: {
          activity,
          checkins: checkinSeries,
          journal: journalSeries,
          lessons: lessonSeries,
          modules: moduleSeries ?? signupDates.map((date) => ({ date, count: 0 })),
          certificates: certificateSeries ?? signupDates.map((date) => ({ date, count: 0 })),
          reflections: reflectionSeries,
          questionnaires: questionnaireSeries,
          readiness: readinessSeries ?? signupDates.map((date) => ({ date, count: 0 })),
        },
      };
    })();

    return NextResponse.json(
      {
        // Overview
        totalUsers: nonAdminAuthUsers.length,
        totalSessions: totalSessionsSum,
        intakeCompleted: intakeCompleted as number,
        activeUsers7d,
        activeUsers30d,

        // Trends (last 30 days)
        signupsByDay,
        sessionsByDay,
        moodByDay,

        // Ratings & feedback
        ratingDistribution,

        // Stress metrics
        stressReduction,
        practice,
        app: member,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('[admin/analytics] Error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
