import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireOwner } from '@/lib/adminAccess';
import { supabaseServer } from '@/lib/supabaseClient';

export async function GET(request: NextRequest, context: { params: Promise<{ userId: string }> }) {
  const actor = await requireOwner(request);
  if (actor instanceof NextResponse) return actor;

  const { userId } = await context.params;
  if (!userId) return new NextResponse(null, { status: 404 });

  const { data, error } = await supabaseServer
    .from('user_avatars')
    .select('mime_type, image_base64')
    .eq('user_id', userId)
    .maybeSingle();

  if (error || !data?.image_base64 || typeof data.image_base64 !== 'string') {
    return new NextResponse(null, { status: 404 });
  }

  const mime = typeof data.mime_type === 'string' ? data.mime_type : 'image/jpeg';
  return new NextResponse(Buffer.from(data.image_base64, 'base64'), {
    status: 200,
    headers: {
      'Content-Type': mime,
      'Cache-Control': 'private, no-store',
    },
  });
}
