import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/adminAuth';
import { apiError, missingRelation, schemaMissingResponse } from '@/lib/apiError';
import { loadModule, withUserCompletions } from '@/lib/modules';
import { supabaseServer } from '@/lib/supabaseClient';
import { fullNameFromUser } from '@/lib/userName';

export async function GET(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { slug: key } = await context.params;
    const record = await supabaseServer
      .from('module_certificates')
      .select('certificate_key, module_id, earned_at')
      .eq('user_id', userResult.user.id)
      .eq('certificate_key', decodeURIComponent(key))
      .maybeSingle();

    if (record.error) {
      if (missingRelation(record.error)) {
        return schemaMissingResponse('Certificate', 'supabase/026_module_certificates.sql');
      }
      throw new Error(record.error.message);
    }
    if (!record.data?.module_id || typeof record.data.certificate_key !== 'string') {
      return NextResponse.json({ error: 'Certificate not found.' }, { status: 404 });
    }

    const moduleRow = await supabaseServer
      .from('learning_modules')
      .select('slug')
      .eq('id', record.data.module_id)
      .maybeSingle();
    if (moduleRow.error) throw new Error(moduleRow.error.message);
    if (typeof moduleRow.data?.slug !== 'string') {
      return NextResponse.json({ error: 'Certificate not found.' }, { status: 404 });
    }

    const result = await loadModule(moduleRow.data.slug);
    if ('missing' in result) return schemaMissingResponse('Module', 'supabase/010_learning_modules.sql');
    if (!result.module) return NextResponse.json({ error: 'Certificate not found.' }, { status: 404 });

    const [module] = await withUserCompletions([result.module], userResult.user.id);
    const course = module ?? result.module;
    const { data: authUser, error: userError } = await supabaseServer.auth.admin.getUserById(userResult.user.id);
    if (userError || !authUser.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    return NextResponse.json(
      {
        earned: true,
        slug: course.slug,
        title: course.title,
        badge: course.badge,
        holderName: fullNameFromUser(authUser.user, 'Member'),
        earnedAt: typeof record.data.earned_at === 'string' ? record.data.earned_at : null,
        certificateKey: record.data.certificate_key,
        chapters: course.lessons.map((lesson, index) => ({
          position: index + 1,
          title: lesson.title,
          completed: Boolean(lesson.completedAt),
        })),
      },
      { headers: { 'cache-control': 'private, no-store, max-age=0' } }
    );
  } catch (err) {
    return apiError(err, '[api/user/certificates] GET');
  }
}
