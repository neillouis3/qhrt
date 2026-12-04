import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/adminAuth';
import { apiError } from '@/lib/apiError';
import { packagesPath } from '@/lib/billing/catalog';
import {
  applyEntitlementCookie,
  cookiesFromRequest,
  entitlementCookieValue,
  grantOffer,
} from '@/lib/billing/access';
import { getEffectiveOffer, quotePromo, recordPromoRedemption } from '@/lib/billing/offers';
import { activeBillingProvider } from '@/lib/billing/processor';
import { rateLimit } from '@/lib/rateLimiter';

export async function POST(request: NextRequest) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  if (activeBillingProvider() !== 'demo') {
    return NextResponse.json(
      { error: 'Demo checkout is off while card checkout is configured.' },
      { status: 400 }
    );
  }

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const rl = await rateLimit(`${ip}:billing-demo`, 'auth');
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many attempts. Wait a minute and try again.' }, { status: 429 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const offerKey = typeof body.offerKey === 'string' ? body.offerKey : '';
    const moduleSlug = typeof body.moduleSlug === 'string' ? body.moduleSlug : null;
    const offer = await getEffectiveOffer(offerKey);
    if (!offer || offer.kind === 'included') {
      return NextResponse.json({ error: 'That option cannot be unlocked this way.' }, { status: 400 });
    }
    if (!offer.active) {
      return NextResponse.json({ error: 'That option is not on sale right now.' }, { status: 400 });
    }

    const userId = userResult.user.id;
    const promoCode = typeof body.promoCode === 'string' ? body.promoCode.trim() : '';
    const quote = promoCode ? await quotePromo(promoCode, offer, userId) : null;
    if (quote && !quote.ok) return NextResponse.json({ error: quote.error }, { status: 400 });

    const keys = await grantOffer({
      userId,
      offerKey: offer.key,
      source: 'demo',
      cookies: cookiesFromRequest(request),
    });
    if (quote?.ok) {
      await recordPromoRedemption({
        code: quote.code,
        userId,
        offerKey: offer.key,
        amountCents: quote.amountCents,
        discountCents: quote.discountCents,
        ref: `demo:${quote.code}:${userId}`,
      });
    }

    const next = moduleSlug ? `${packagesPath(moduleSlug)}&unlocked=1` : '/packages?unlocked=1';
    const response = NextResponse.json({
      ok: true,
      next,
    });
    const cookie = await entitlementCookieValue(userId, keys);
    applyEntitlementCookie(response, cookie, request.nextUrl.protocol === 'https:');
    return response;
  } catch (err) {
    return apiError(err, '[api/billing/demo] POST');
  }
}
