import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/adminAuth';
import { apiError, schemaMissingResponse } from '@/lib/apiError';
import { canOpenModule, cookiesFromRequest, lockedModuleResponse } from '@/lib/billing/access';
import { issueCertificateKey, moduleEarnedAt } from '@/lib/certificates';
import { listModuleCompletions } from '@/lib/moduleCompletions';
import { loadModule, withUserCompletions } from '@/lib/modules';

export async function GET(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { slug } = await context.params;
    const result = await loadModule(slug);
    if ('missing' in result) return schemaMissingResponse('Module', 'supabase/010_learning_modules.sql');
    if (!result.module) return NextResponse.json({ error: 'Module not found.' }, { status: 404 });
    const access = await canOpenModule(userResult.user.id, slug, cookiesFromRequest(request));
    if (!access.open) {
      return lockedModuleResponse(slug, result.module);
    }
    const [module] = await withUserCompletions([result.module], userResult.user.id);
    const course = module ?? result.module;
    const earnedAt = moduleEarnedAt(course.lessons);
    let certificateKey: string | null = null;
    let completions: string[] = [];
    if (earnedAt) {
      try {
        const issued = await issueCertificateKey(userResult.user.id, course.id, earnedAt);
        if (!('missing' in issued)) certificateKey = issued.key;
      } catch (err) {
        console.error('[api/modules/slug] certificate key', err);
      }
      try {
        completions = (await listModuleCompletions(userResult.user.id, course.id)) ?? [];
      } catch (err) {
        console.error('[api/modules/slug] completions', err);
      }
      if (completions.length === 0) completions = [earnedAt];
    }
    return NextResponse.json({
      module: {
        ...course,
        access: 'open',
        certificateKey,
        completions,
        lessons: course.lessons.map(({ steps, ...lesson }) => lesson),
      },
    });
  } catch (err) {
    return apiError(err, '[api/modules/slug] GET');
  }
}
