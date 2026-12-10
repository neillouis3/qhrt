import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/adminAuth';
import { readAdmin } from '@/lib/adminAccess';
import { apiError, schemaMissingResponse } from '@/lib/apiError';
import { canOpenModule, cookiesFromRequest, lockedModuleResponse } from '@/lib/billing/access';
import { moduleEarnedAt } from '@/lib/certificates';
import { emailCertificate } from '@/lib/email/triggers';
import { recordModuleCompletion } from '@/lib/moduleCompletions';
import {
  completeGuideLesson,
  isPlayableLesson,
  loadModule,
  publishState,
  withUserCompletions,
} from '@/lib/modules';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string; position: string }> }
) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { slug, position } = await context.params;
    const preview = request.nextUrl.searchParams.get('preview') === '1';
    const actor = preview ? await readAdmin(request) : null;
    if (preview && actor instanceof NextResponse) {
      return NextResponse.json({ error: 'Only an admin can preview a draft.' }, { status: 403 });
    }
    const result = await loadModule(slug, {
      preview: preview && !(actor instanceof NextResponse),
    });
    if ('missing' in result)
      return schemaMissingResponse('Module', 'supabase/010_learning_modules.sql');
    if (!result.module) return NextResponse.json({ error: 'Module not found.' }, { status: 404 });
    const access = await canOpenModule(userResult.user.id, slug, cookiesFromRequest(request));
    if (!access.open && !preview) return lockedModuleResponse(slug, result.module);
    const lesson = result.module.lessons.find(
      (item) => item.position === Number(position) && isPlayableLesson(item.kind)
    );
    if (!lesson) return NextResponse.json({ error: 'Lesson not found.' }, { status: 404 });
    return NextResponse.json({
      module: { id: result.module.id, slug: result.module.slug, title: result.module.title },
      lesson,
      draft:
        preview &&
        (publishState(result.module) !== 'live' || publishState(lesson) !== 'live' || Boolean(lesson.draft)),
    });
  } catch (err) {
    return apiError(err, '[api/modules/lesson] GET');
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string; position: string }> }
) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { slug, position } = await context.params;
    if (request.nextUrl.searchParams.get('preview') === '1') {
      return NextResponse.json({ error: 'A preview does not save progress.' }, { status: 400 });
    }
    const result = await loadModule(slug);
    if ('missing' in result)
      return schemaMissingResponse('Module', 'supabase/010_learning_modules.sql');
    if (!result.module) return NextResponse.json({ error: 'Module not found.' }, { status: 404 });
    const access = await canOpenModule(userResult.user.id, slug, cookiesFromRequest(request));
    if (!access.open) return lockedModuleResponse(slug, result.module);
    const lesson = result.module.lessons.find(
      (item) => item.position === Number(position) && isPlayableLesson(item.kind)
    );
    if (!lesson) return NextResponse.json({ error: 'Lesson not found.' }, { status: 404 });

    const saved = await completeGuideLesson(userResult.user.id, lesson.id);
    if ('missing' in saved) {
      return schemaMissingResponse(
        'Module completions',
        'supabase/012_module_lesson_completions.sql'
      );
    }

    const lastPosition = Math.max(...result.module.lessons.map((item) => item.position));
    try {
      const [course] = await withUserCompletions([result.module], userResult.user.id);
      const earnedAt = course ? moduleEarnedAt(course.lessons) : null;
      if (course && earnedAt) {
        if (lesson.position === lastPosition)
          await recordModuleCompletion(userResult.user.id, result.module.id);
        const justEarned = Date.now() - Date.parse(earnedAt) < 10 * 60_000;
        if (justEarned)
          emailCertificate({
            userId: userResult.user.id,
            moduleId: result.module.id,
            moduleTitle: result.module.title,
            moduleSlug: result.module.slug,
            earnedAt,
          });
      }
    } catch (err) {
      console.error('[api/modules/lesson] module completion', err);
    }
    return NextResponse.json({ completedAt: saved.completedAt });
  } catch (err) {
    return apiError(err, '[api/modules/lesson] POST');
  }
}
