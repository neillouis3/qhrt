import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/adminAuth';
import { apiError } from '@/lib/apiError';
import { moduleAccessFromKeys, publicOfferView } from '@/lib/billing/catalog';
import { entitledOfferKeys, cookiesFromRequest, userAppRole } from '@/lib/billing/access';
import { getEffectiveOffers } from '@/lib/billing/offers';
import { activeBillingProvider } from '@/lib/billing/processor';

export async function GET(request: NextRequest) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const [keys, role, offers] = await Promise.all([
      entitledOfferKeys(userResult.user.id, cookiesFromRequest(request)),
      userAppRole(userResult.user.id),
      getEffectiveOffers(),
    ]);
    const entitled = role === 'admin' ? new Set(offers.map((offer) => offer.key)) : keys;
    const moduleSlug = request.nextUrl.searchParams.get('module');

    const provider = activeBillingProvider();
    return NextResponse.json({
      intro:
        'Foundation is included. Add a lesson, or open all of them.',
      provider,
      helcim: provider === 'helcim',
      stripe: provider === 'stripe',
      demo: provider === 'demo',
      role,
      moduleSlug,
      offers: offers
        .filter((offer) => offer.active || entitled.has(offer.key))
        .map((offer) => ({
          ...publicOfferView(offer),
          entitled: role === 'admin' || offer.kind === 'included' || entitled.has(offer.key),
        })),
      access: moduleSlug
        ? role === 'admin'
          ? 'open'
          : moduleAccessFromKeys(moduleSlug, entitled)
        : null,
    });
  } catch (err) {
    return apiError(err, '[api/billing/offers] GET');
  }
}
