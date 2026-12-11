import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/adminAuth';
import { apiError } from '@/lib/apiError';
import { canOpenModule, cookiesFromRequest, lockedModuleResponse } from '@/lib/billing/access';
import { loadModule } from '@/lib/modules';
import { listenSegments, loadPodcastModuleIds } from '@/lib/podcast';
import { rateLimit } from '@/lib/rateLimiter';
import { synthesizeSpeech, VOICE_BUCKET_UNAVAILABLE } from '@/lib/voiceover';

/** Audio for one part of a podcast chapter. 204 means the browser should speak it itself. */
export async function GET(request: NextRequest) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const rl = await rateLimit(`${userResult.user.id}:voice`, 'voice');
  if (!rl.success) {
    return NextResponse.json({ error: 'Please wait a moment before playing again.' }, { status: 429 });
  }

  try {
    const params = request.nextUrl.searchParams;
    const slug = params.get('slug') ?? '';
    const position = Number(params.get('position'));
    const index = Number(params.get('index') ?? '0');

    const result = await loadModule(slug);
    if ('missing' in result || !result.module) {
      return NextResponse.json({ error: 'Module not found.' }, { status: 404 });
    }
    const podcast = await loadPodcastModuleIds();
    if ('missing' in podcast || !podcast.has(result.module.id)) {
      return NextResponse.json({ error: 'This module is not available to listen to.' }, { status: 404 });
    }
    const access = await canOpenModule(userResult.user.id, slug, cookiesFromRequest(request));
    if (!access.open) return lockedModuleResponse(slug, result.module);

    const lesson = result.module.lessons.find((item) => item.position === position);
    const text = lesson ? listenSegments(lesson)[index] : undefined;
    if (!text) return NextResponse.json({ error: 'Nothing to play here.' }, { status: 404 });

    const audio = await synthesizeSpeech(text);
    if ('error' in audio) {
      if (audio.status === 204 || audio.error === VOICE_BUCKET_UNAVAILABLE) {
        return new NextResponse(null, { status: 204 });
      }
      return NextResponse.json({ error: audio.error }, { status: audio.status });
    }
    return new NextResponse(new Uint8Array(audio.buffer), {
      status: 200,
      headers: { 'Content-Type': audio.mime, 'Cache-Control': 'private, max-age=86400' },
    });
  } catch (err) {
    return apiError(err, '[api/listen/voice] GET');
  }
}
