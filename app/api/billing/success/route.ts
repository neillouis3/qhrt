import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { appOrigin } from '@/lib/appOrigin';
import { packagesPath } from '@/lib/billing/catalog';
import {
  applyEntitlementCookie,
  cookiesFromRequest,
  entitlementCookieValue,
  grantOffer,
  rememberStripeCustomer,
} from '@/lib/billing/access';
import { recordStripePromo } from '@/lib/billing/stripePromo';
import { getStripe } from '@/lib/billing/stripe';

export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get('session_id');
  const origin = appOrigin(request);
  const fail = NextResponse.redirect(new URL('/packages?checkout=error', origin));
  if (!sessionId) return fail;

  const stripe = getStripe();
  if (!stripe) return fail;

  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const paid = session.payment_status === 'paid' || session.status === 'complete';
    const userId =
      (typeof session.metadata?.userId === 'string' && session.metadata.userId) ||
      (typeof session.client_reference_id === 'string' ? session.client_reference_id : '');
    const offerKey = typeof session.metadata?.offerKey === 'string' ? session.metadata.offerKey : '';

    if (!paid || !userId || !offerKey) return fail;

    if (typeof session.customer === 'string') {
      await rememberStripeCustomer(userId, session.customer);
    }

    const keys = await grantOffer({
      userId,
      offerKey,
      source: 'stripe',
      cookies: cookiesFromRequest(request),
      stripeCheckoutSessionId: session.id,
      stripeSubscriptionId: typeof session.subscription === 'string' ? session.subscription : null,
    });

    await recordStripePromo(session, userId, offerKey);

    const response = NextResponse.redirect(
      new URL(`${packagesPath()}?unlocked=1`, origin)
    );
    const cookie = await entitlementCookieValue(userId, keys);
    applyEntitlementCookie(response, cookie, origin.startsWith('https:'));
    return response;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[api/billing/success] GET:', message);
    return fail;
  }
}
