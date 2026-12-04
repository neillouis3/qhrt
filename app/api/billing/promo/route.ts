import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/adminAuth';
import { apiError } from '@/lib/apiError';
import { formatOfferPrice } from '@/lib/billing/catalog';
import { getEffectiveOffer, getEffectiveOffers, quotePromo } from '@/lib/billing/offers';
import { rateLimit } from '@/lib/rateLimiter';

/**
 * `?code=SPRING&offer=program` quotes one offer.
 * `?code=SPRING` checks the code and lists the offers it applies to.
 */
export async function GET(request: NextRequest) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const rl = await rateLimit(`${ip}:billing-promo`, 'auth');
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many attempts. Wait a minute and try again.' }, { status: 429 });
  }

  try {
    const code = request.nextUrl.searchParams.get('code') ?? '';
    const offerKey = request.nextUrl.searchParams.get('offer');
    const userId = userResult.user.id;

    if (offerKey) {
      const offer = await getEffectiveOffer(offerKey);
      if (!offer || offer.kind === 'included' || !offer.active) {
        return NextResponse.json({ error: 'That option is not on sale.' }, { status: 400 });
      }
      const quote = await quotePromo(code, offer, userId);
      if (!quote.ok) return NextResponse.json({ error: quote.error }, { status: 400 });
      return NextResponse.json({
        ...quote,
        price: formatOfferPrice({ ...offer, priceCents: quote.amountCents }),
        listPrice: formatOfferPrice(offer),
      });
    }

    const offers = (await getEffectiveOffers()).filter((offer) => offer.active && offer.kind !== 'included');
    const quotes = await Promise.all(offers.map(async (offer) => ({ offer, quote: await quotePromo(code, offer, userId) })));
    const applies = quotes.filter((item) => item.quote.ok);
    if (applies.length === 0) {
      const first = quotes.find((item) => !item.quote.ok)?.quote;
      return NextResponse.json(
        { error: first && !first.ok ? first.error.replace(/ to .+\.$/, ' here.') : 'That code is not valid.' },
        { status: 400 }
      );
    }
    const firstOk = applies[0]!.quote;
    return NextResponse.json({
      ok: true,
      code: firstOk.ok ? firstOk.code : code,
      label: firstOk.ok ? firstOk.label : '',
      offers: applies.map((item) => ({
        key: item.offer.key,
        title: item.offer.title,
        price: item.quote.ok ? formatOfferPrice({ ...item.offer, priceCents: item.quote.amountCents }) : '',
      })),
    });
  } catch (err) {
    return apiError(err, '[api/billing/promo] GET');
  }
}
