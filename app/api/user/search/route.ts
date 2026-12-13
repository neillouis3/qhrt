import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/adminAuth';
import { apiError } from '@/lib/apiError';
import { canOpenModule, cookiesFromRequest } from '@/lib/billing/access';
import { lessonsOfferPath, offerKeyForModule } from '@/lib/billing/catalog';
import { loadModules, withUserCompletions } from '@/lib/modules';
import { PRACTICE_CATALOG } from '@/lib/practices';

export interface SearchLessonHit {
  id: string;
  kind: 'module' | 'chapter';
  title: string;
  subtitle: string;
  href: string;
  completed: boolean;
  locked: boolean;
}

export interface SearchPracticeHit {
  id: string;
  title: string;
  cue: string;
  href: string;
}

export async function GET(request: NextRequest) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const raw = (request.nextUrl.searchParams.get('q') ?? '').trim();
  const needle = raw.toLowerCase();
  if (needle.length < 2) {
    return NextResponse.json({ lessons: [], practices: [] });
  }

  const userId = userResult.user.id;
  const cookies = cookiesFromRequest(request);
  const themeNeedle = needle.startsWith('#') ? needle.slice(1) : null;

  try {
    const loadedModules = await loadModules();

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
      practices,
    });
  } catch (err) {
    return apiError(err, '[api/user/search] GET');
  }
}
