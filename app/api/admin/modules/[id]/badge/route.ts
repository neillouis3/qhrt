import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { logAdminAction, readAdmin } from '@/lib/adminAccess';
import { apiError, schemaMissingResponse } from '@/lib/apiError';
import { clearBadgeImage, saveBadgeImage, saveBadgePreset } from '@/lib/moduleBadgeStore';
import { BADGE_SQL_FILE, isBadgeHex, isBadgeIconScale, isBadgePreset, isBadgeShape } from '@/lib/moduleBadges';
import { rateLimit } from '@/lib/rateLimiter';

const TAG = '[api/admin/modules/badge]';

function badgeResponse(result: { badge: unknown } | { missing: true } | { notFound: true } | { error: string }) {
  if ('error' in result) return NextResponse.json({ error: result.error }, { status: 400 });
  if ('missing' in result) return schemaMissingResponse('Achievement badge', BADGE_SQL_FILE);
  if ('notFound' in result) return NextResponse.json({ error: 'Lesson not found.' }, { status: 404 });
  return NextResponse.json({ badge: result.badge });
}

export async function PUT(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const actor = await readAdmin(request);
  if (actor instanceof NextResponse) return actor;

  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const preset = body && typeof body === 'object' ? body.preset : null;
    if (!isBadgePreset(preset)) {
      return NextResponse.json({ error: 'Choose a badge.' }, { status: 400 });
    }
    const from = body && typeof body === 'object' && isBadgeHex(body.from) ? body.from : null;
    const to = body && typeof body === 'object' && isBadgeHex(body.to) ? body.to : null;
    const shape = body && typeof body === 'object' && isBadgeShape(body.shape) ? body.shape : null;
    const iconScale = body && typeof body === 'object' && isBadgeIconScale(body.iconScale) ? body.iconScale : null;
    const result = await saveBadgePreset(id, preset, { from, to, shape, iconScale });
    if ('badge' in result) await logAdminAction(actor.id, 'badge.update', 'Updated a module badge.');
    return badgeResponse(result);
  } catch (err) {
    return apiError(err, `${TAG} PUT`);
  }
}

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const actor = await readAdmin(request);
  if (actor instanceof NextResponse) return actor;

  try {
    const { id } = await context.params;
    const rl = await rateLimit(`${id}:module-badge`, 'auth');
    if (!rl.success) {
      const retryAfter = rl.reset ? Math.max(1, Math.ceil((rl.reset - Date.now()) / 1000)) : 60;
      return NextResponse.json(
        { error: 'Too many attempts. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(retryAfter) } }
      );
    }

    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return NextResponse.json({ error: 'Choose an image to upload.' }, { status: 400 });
    const bytes = new Uint8Array(await file.arrayBuffer());
    const result = await saveBadgeImage(id, bytes);
    if ('badge' in result) await logAdminAction(actor.id, 'badge.update', 'Updated a module badge.');
    return badgeResponse(result);
  } catch (err) {
    return apiError(err, `${TAG} POST`);
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const actor = await readAdmin(request);
  if (actor instanceof NextResponse) return actor;

  try {
    const { id } = await context.params;
    const result = await clearBadgeImage(id);
    if ('badge' in result) await logAdminAction(actor.id, 'badge.update', 'Cleared a module badge.');
    return badgeResponse(result);
  } catch (err) {
    return apiError(err, `${TAG} DELETE`);
  }
}
