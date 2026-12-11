import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/adminAuth';
import { apiError, schemaMissingResponse } from '@/lib/apiError';
import { canOpenModule, cookiesFromRequest } from '@/lib/billing/access';
import { moduleAccessFromKeys } from '@/lib/billing/catalog';
import { loadModules, withUserCompletions } from '@/lib/modules';
import { listenSegments, loadPodcastModuleIds } from '@/lib/podcast';

export type ListenChapter = {
  position: number;
  title: string;
  minutes: number;
  completedAt: string | null;
  segments: string[];
};

export type ListenModule = {
  slug: string;
  title: string;
  description: string | null;
  badge: unknown;
  locked: boolean;
  chapters: ListenChapter[];
};

export async function GET(request: NextRequest) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const loaded = await loadModules();
    if ('missing' in loaded) return schemaMissingResponse('Module', 'supabase/010_learning_modules.sql');
    const podcast = await loadPodcastModuleIds();
    if ('missing' in podcast) return NextResponse.json({ modules: [], schemaMissing: true });

    const picked = loaded.modules.filter((module) => podcast.has(module.id));
    const first = picked[0];
    if (!first) return NextResponse.json({ modules: [] });

    const userId = userResult.user.id;
    const [access, withProgress] = await Promise.all([
      canOpenModule(userId, first.slug, cookiesFromRequest(request)),
      withUserCompletions(picked, userId),
    ]);

    const modules: ListenModule[] = withProgress
      .map((module) => {
        const locked = access.role !== 'admin' && moduleAccessFromKeys(module.slug, access.keys) !== 'open';
        const chapters = module.lessons
          .map((lesson) => ({
            position: lesson.position,
            title: lesson.title,
            minutes: lesson.minutes,
            completedAt: lesson.completedAt,
            segments: listenSegments(lesson),
          }))
          .filter((chapter) => chapter.segments.length > 0)
          .map((chapter) => (locked ? { ...chapter, segments: [] } : chapter));
        return {
          slug: module.slug,
          title: module.title,
          description: module.description,
          badge: module.badge,
          locked,
          chapters,
        };
      })
      .filter((module) => module.chapters.length > 0);

    return NextResponse.json({ modules });
  } catch (err) {
    return apiError(err, '[api/listen] GET');
  }
}
