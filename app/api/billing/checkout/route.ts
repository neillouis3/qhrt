import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/adminAuth';
import { apiError } from '@/lib/apiError';
import { appOrigin } from '@/lib/appOrigin';
import { lessonsOfferPath, packagesPath } from '@/lib/billing/catalog';
import {
  applyEntitlementCookie,
  cookiesFromRequest,
  entitlementCookieValue,
  grantOffer,
  rememberStripeCustomer,
  stripeCustomerIdForUser,
} from '@/lib/billing/access';
import {
  applyHelcimCheckoutCookie,
  encodeHelcimCheckoutCookie,
  helcimCurrency,
  helcimInvoiceNumber,
  initializeHelcimPay,
} from '@/lib/billing/helcim';
import { getEffectiveOffer, quotePromo, recordPromoRedemption } from '@/lib/billing/offers';
import { activeBillingProvider } from '@/lib/billing/processor';
import { getStripe } from '@/lib/billing/stripe';
import { rateLimit } from '@/lib/rateLimiter';

export async function POST(request: NextRequest) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const rl = await rateLimit(`${ip}:billing-checkout`, 'auth');
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many attempts. Wait a minute and try again.' }, { status: 429 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const offerKey = typeof body.offerKey === 'string' ? body.offerKey : '';
    const moduleSlug = typeof body.moduleSlug === 'string' ? body.moduleSlug : null;
    const offer = await getEffectiveOffer(offerKey);
    if (!offer || offer.kind === 'included' || offer.priceCents <= 0) {
      return NextResponse.json({ error: 'That option cannot be purchased.' }, { status: 400 });
    }
    if (!offer.active) {
      return NextResponse.json({ error: 'That option is not on sale right now.' }, { status: 400 });
    }

    const userId = userResult.user.id;
    let amountCents = offer.priceCents;
    let promo: { code: string; discountCents: number } | null = null;
    if (typeof body.promoCode === 'string' && body.promoCode.trim()) {
      const quote = await quotePromo(body.promoCode, offer, userId);
      if (!quote.ok) return NextResponse.json({ error: quote.error }, { status: 400 });
      amountCents = quote.amountCents;
      promo = { code: quote.code, discountCents: quote.discountCents };
    }

    const origin = appOrigin(request);
    const secure = origin.startsWith('https:');

    if (amountCents <= 0 && promo) {
      const keys = await grantOffer({ userId, offerKey: offer.key, source: 'grant', cookies: cookiesFromRequest(request) });
      await recordPromoRedemption({
        code: promo.code,
        userId,
        offerKey: offer.key,
        amountCents: 0,
        discountCents: promo.discountCents,
        ref: `free:${promo.code}:${userId}`,
      });
      const response = NextResponse.json({
        provider: 'free',
        url: moduleSlug ? `${packagesPath(moduleSlug)}&unlocked=1` : '/packages?unlocked=1',
        demo: false,
      });
      applyEntitlementCookie(response, await entitlementCookieValue(userId, keys), secure);
      return response;
    }

    const provider = activeBillingProvider();

    if (provider === 'demo') {
      const confirm = new URL('/packages/confirm', origin);
      confirm.searchParams.set('offer', offer.key);
      if (moduleSlug) confirm.searchParams.set('module', moduleSlug);
      if (promo) confirm.searchParams.set('promo', promo.code);
      return NextResponse.json({
        provider: 'demo',
        url: `${confirm.pathname}${confirm.search}`,
        demo: true,
      });
    }

    if (provider === 'helcim') {
      const invoiceNumber = helcimInvoiceNumber(userId, offer.key);
      const { checkoutToken, secretToken } = await initializeHelcimPay({
        amountCents,
        currency: helcimCurrency(),
        invoiceNumber,
      });
      const cookieValue = await encodeHelcimCheckoutCookie({
        checkoutToken,
        secretToken,
        userId,
        offerKey: offer.key,
        amountCents,
        currency: helcimCurrency(),
        invoiceNumber,
        exp: Date.now() + 60 * 60 * 1000,
        ...(promo ? { promoCode: promo.code, discountCents: promo.discountCents } : {}),
      });
      const response = NextResponse.json({
        provider: 'helcim',
        checkoutToken,
        demo: false,
      });
      applyHelcimCheckoutCookie(response, cookieValue, secure);
      return response;
    }

    const stripe = getStripe();
    if (!stripe) {
      return NextResponse.json({ error: 'Billing is not configured.' }, { status: 503 });
    }

    const existingCustomer = await stripeCustomerIdForUser(userId);
    const metadata: Record<string, string> = {
      userId,
      offerKey: offer.key,
      ...(promo ? { promoCode: promo.code, discountCents: String(promo.discountCents) } : {}),
    };
    const cancelPath = lessonsOfferPath(offer.key);

    const session = await stripe.checkout.sessions.create({
      mode: offer.interval ? 'subscription' : 'payment',
      customer: existingCustomer || undefined,
      client_reference_id: userId,
      metadata,
      success_url: `${origin}/api/billing/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}${cancelPath}`,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: offer.currency,
            unit_amount: amountCents,
            product_data: {
              name: promo ? `${offer.title} (${promo.code})` : offer.title,
              description: offer.summary,
            },
            ...(offer.interval ? { recurring: { interval: offer.interval } } : {}),
          },
        },
      ],
    });

    if (typeof session.customer === 'string') {
      await rememberStripeCustomer(userId, session.customer);
    }

    if (!session.url) {
      return NextResponse.json({ error: 'Could not start checkout.' }, { status: 502 });
    }

    return NextResponse.json({ provider: 'stripe', url: session.url, demo: false });
  } catch (err) {
    return apiError(err, '[api/billing/checkout] POST');
  }
}
