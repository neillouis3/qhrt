import { NextResponse } from 'next/server';
import { publicOfferView } from '@/lib/billing/catalog';
import { getEffectiveOffers } from '@/lib/billing/offers';

/** Offers on sale, with admin prices applied. Public, for the pricing page. */
export async function GET() {
  const offers = await getEffectiveOffers();
  return NextResponse.json(
    { offers: offers.filter((offer) => offer.active).map(publicOfferView) },
    { headers: { 'cache-control': 'public, max-age=30' } }
  );
}
