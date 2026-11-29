import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/adminAuth';
import { apiError } from '@/lib/apiError';
import { cookiesFromRequest, entitledOfferKeys } from '@/lib/billing/access';
import { BILLING_OFFERS, PROGRAM_OFFER_KEY } from '@/lib/billing/catalog';
import { supabaseServer } from '@/lib/supabaseClient';

const SEEN_KEY = 'bundle_promo_seen_at';

export async function GET(request: NextRequest) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const meta = (userResult.user.user_metadata ?? {}) as Record<string, unknown>;
    if (typeof meta[SEEN_KEY] === 'string') return NextResponse.json({ show: false, entitled: [] });

    const keys = await entitledOfferKeys(userResult.user.id, cookiesFromRequest(request));
    if (keys.has(PROGRAM_OFFER_KEY)) return NextResponse.json({ show: false, entitled: [] });

    return NextResponse.json(
      {
        show: true,
        entitled: BILLING_OFFERS.filter((offer) => keys.has(offer.key)).map((offer) => offer.key),
      },
      { headers: { 'cache-control': 'private, no-store, max-age=0' } }
    );
  } catch (err) {
    return apiError(err, '[api/user/bundle-promo] GET');
  }
}

export async function POST(request: NextRequest) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const userId = userResult.user.id;
    const { data, error } = await supabaseServer.auth.admin.getUserById(userId);
    if (error) return apiError(error, '[api/user/bundle-promo] getUserById');
    const meta = (data.user?.user_metadata ?? {}) as Record<string, unknown>;
    if (typeof meta[SEEN_KEY] === 'string') return NextResponse.json({ ok: true });

    const { error: updateError } = await supabaseServer.auth.admin.updateUserById(userId, {
      user_metadata: { ...meta, [SEEN_KEY]: new Date().toISOString() },
    });
    if (updateError) return apiError(updateError, '[api/user/bundle-promo] updateUserById');
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err, '[api/user/bundle-promo] POST');
  }
}
