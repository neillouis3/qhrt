import type Stripe from 'stripe';
import { recordPromoRedemption } from '@/lib/billing/offers';

/** Records the promo code carried in checkout metadata, once per session. */
export async function recordStripePromo(session: Stripe.Checkout.Session, userId: string, offerKey: string) {
  const code = typeof session.metadata?.promoCode === 'string' ? session.metadata.promoCode : '';
  if (!code) return;
  await recordPromoRedemption({
    code,
    userId,
    offerKey,
    amountCents: session.amount_total ?? 0,
    discountCents: Number(session.metadata?.discountCents) || 0,
    ref: `stripe:${session.id}`,
  });
}
