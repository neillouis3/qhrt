import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/adminAuth';
import { missingRelation } from '@/lib/apiError';
import {
  ANNOUNCEMENT_COLUMNS,
  announcementFromRow,
  announcementStatus,
  FALLBACK_ANNOUNCEMENT,
} from '@/lib/announcements';
import { memberIsPaid } from '@/lib/audience';
import { supabaseServer } from '@/lib/supabaseClient';

/** The newest live announcement for the signed-in member's audience. */
export async function GET(request: NextRequest) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ announcement: null }, { status: 401 });

  const { data, error } = await supabaseServer
    .from('announcements')
    .select(ANNOUNCEMENT_COLUMNS)
    .eq('active', true)
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) {
    if (missingRelation(error)) return NextResponse.json({ announcement: FALLBACK_ANNOUNCEMENT });
    console.error('[api/announcements] GET', error.message);
    return NextResponse.json({ announcement: null });
  }

  const live = (data ?? []).map(announcementFromRow).filter((item) => announcementStatus(item) === 'live');
  let paid: boolean | null = null;
  for (const item of live) {
    if (item.audience !== 'all') {
      paid ??= await memberIsPaid(userResult.user.id, request);
      if (item.audience === 'paid' ? !paid : paid) continue;
    }
    return NextResponse.json({ announcement: item }, { headers: { 'cache-control': 'private, no-store' } });
  }
  return NextResponse.json({ announcement: null }, { headers: { 'cache-control': 'private, no-store' } });
}
