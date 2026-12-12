import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/adminAuth';
import { createUserClient } from '@/lib/supabaseClient';
import { apiError } from '@/lib/apiError';
import { canOpenModule, cookiesFromRequest } from '@/lib/billing/access';
import { lessonsOfferPath, offerKeyForModule } from '@/lib/billing/catalog';
import { loadModules, withUserCompletions } from '@/lib/modules';
import { isHomeCheckInDiaryEntry } from '@/lib/homeCheckIn';
import { themesIn } from '@/lib/diaryThemes';
import { PRACTICE_CATALOG } from '@/lib/practices';
import { toDateKey } from '@/lib/dateKey';

export interface SearchLessonHit {
  id: string;
  kind: 'module' | 'chapter';
  title: string;
  subtitle: string;
  href: string;
  completed: boolean;
  locked: boolean;
}

export interface SearchJournalHit {
  id: string;
  title: string | null;
  snippet: string;
  date: string;
  href: string;
}

export interface SearchPracticeHit {
  id: string;
  title: string;
  cue: string;
  href: string;
}

function makeSnippet(text: string, needle: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= 120) return clean;
  const idx = clean.toLowerCase().indexOf(needle);
  if (idx < 0) return `${clean.slice(0, 117)}…`;
  const start = Math.max(0, idx - 35);
  const end = Math.min(clean.length, start + 120);
  return `${start > 0 ? '…' : ''}${clean.slice(start, end)}${end < clean.length ? '…' : ''}`;
}

export async function GET(request: NextRequest) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const raw = (request.nextUrl.searchParams.get('q') ?? '').trim();
  const needle = raw.toLowerCase();
  if (needle.length < 2) {
    return NextResponse.json({ lessons: [], journal: [], practices: [] });
  }

  const userId = userResult.user.id;
  const db = createUserClient(request);
  const cookies = cookiesFromRequest(request);
  const themeNeedle = needle.startsWith('#') ? needle.slice(1) : null;

  try {
    const [loadedModules, diaryRes] = await Promise.all([
      loadModules(),
      db
        .from('diary_entries')
        .select('id, entry_date, title, body, created_at')
        .eq('user_id', userId)
        .order('entry_date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(300),
    ]);

    const lessons: SearchLessonHit[] = [];
    if ('modules' in loadedModules) {
      const withProgress = await withUserCompletions(loadedModules.modules, userId);
      const withAccess = await Promise.all(
        withProgress.map(async (module) => {
          const access = await canOpenModule(userId, module.slug, cookies);
          return { ...module, locked: !access.open };
        })
      );

      for (const module of withAccess) {
        const modText = `${module.title} ${module.description ?? ''}`.toLowerCase();
        const done = module.lessons.filter((l) => Boolean(l.completedAt)).length;
        const total = module.lessons.length;
        if (!themeNeedle && modText.includes(needle)) {
          lessons.push({
            id: `module-${module.id}`,
            kind: 'module',
            title: module.title,
            subtitle: module.locked
              ? 'Locked module'
              : total > 0
                ? `Module · ${done} of ${total} chapters`
                : 'Module',
            href: module.locked
              ? lessonsOfferPath(offerKeyForModule(module.slug))
              : `/modules/${module.slug}`,
            completed: total > 0 && done === total,
            locked: module.locked,
          });
        }
        for (const lesson of module.lessons) {
          const lessonText = `${lesson.title} ${lesson.description ?? ''} ${module.title}`.toLowerCase();
          if (!themeNeedle && lessonText.includes(needle)) {
            lessons.push({
              id: `lesson-${lesson.id}`,
              kind: 'chapter',
              title: lesson.title,
              subtitle: `${module.title} · Chapter ${lesson.position}`,
              href: module.locked
                ? lessonsOfferPath(offerKeyForModule(module.slug))
                : lesson.href,
              completed: Boolean(lesson.completedAt),
              locked: module.locked,
            });
          }
        }
      }
    }

    const diaryRows = diaryRes.error ? [] : (diaryRes.data ?? []);
    const journal: SearchJournalHit[] = [];
    for (const row of diaryRows) {
      if (
        isHomeCheckInDiaryEntry({
          title: typeof row.title === 'string' ? row.title : null,
        })
      ) {
        continue;
      }
      const title = typeof row.title === 'string' && row.title.trim() ? row.title.trim() : null;
      const body = typeof row.body === 'string' ? row.body : '';
      const combined = `${title ?? ''} ${body}`;
      const matched = themeNeedle
        ? themesIn(combined).includes(themeNeedle)
        : combined.toLowerCase().includes(needle);
      if (!matched) continue;
      const date = toDateKey(String(row.entry_date));
      journal.push({
        id: String(row.id),
        title,
        snippet: makeSnippet(body, themeNeedle ?? needle),
        date,
        href: `/journal?date=${encodeURIComponent(date)}`,
      });
      if (journal.length >= 10) break;
    }

    const practices: SearchPracticeHit[] = themeNeedle
      ? []
      : PRACTICE_CATALOG.filter((item) =>
          `${item.title} ${item.cue}`.toLowerCase().includes(needle)
        ).map((item) => ({
          id: item.id,
          title: item.title,
          cue: item.cue,
          href: item.href,
        }));

    return NextResponse.json({
      lessons: lessons.slice(0, 10),
      journal,
      practices,
    });
  } catch (err) {
    return apiError(err, '[api/user/search] GET');
  }
}
