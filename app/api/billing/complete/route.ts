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
  rememberBillingEvent,
  rememberHelcimCustomer,
} from '@/lib/billing/access';
import {
  HELCIM_CHECKOUT_COOKIE,
  clearHelcimCheckoutCookie,
  decodeHelcimCheckoutCookie,
  helcimAmountMatches,
  helcimHashMatches,
  helcimPaymentApproved,
  parseHelcimEventMessage,
} from '@/lib/billing/helcim';
import { recordPromoRedemption } from '@/lib/billing/offers';
import { rateLimit } from '@/lib/rateLimiter';

export async function POST(request: NextRequest) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const rl = await rateLimit(`${ip}:billing-complete`, 'auth');
  if (!rl.success) {
    return NextResponse.json({ error: 'Too many attempts. Wait a minute and try again.' }, { status: 429 });
  }

  try {
    const session = await decodeHelcimCheckoutCookie(request.cookies.get(HELCIM_CHECKOUT_COOKIE)?.value);
    if (!session || session.userId !== userResult.user.id) {
      return NextResponse.json({ error: 'Checkout expired. Try again.' }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    const checkoutToken = typeof body.checkoutToken === 'string' ? body.checkoutToken : '';
    if (!checkoutToken || checkoutToken !== session.checkoutToken) {
      return NextResponse.json({ error: 'Checkout does not match this session.' }, { status: 400 });
    }

    const parsed = parseHelcimEventMessage(body.eventMessage);
    if (!parsed) {
      return NextResponse.json({ error: 'Helcim did not return a payment result.' }, { status: 400 });
    }
    if (!helcimHashMatches(parsed.dataJson, session.secretToken, parsed.hash)) {
      return NextResponse.json({ error: 'Payment could not be verified.' }, { status: 400 });
    }
    if (!helcimPaymentApproved(parsed.data)) {
      return NextResponse.json({ error: 'Payment was not approved.' }, { status: 400 });
    }
    if (!helcimAmountMatches(parsed.data, session.amountCents)) {
      return NextResponse.json({ error: 'Payment amount does not match this lesson.' }, { status: 400 });
    }

    const transactionId = parsed.data.transactionId != null ? String(parsed.data.transactionId) : '';
    if (transactionId) {
      await rememberBillingEvent(`helcim:${transactionId}`, 'helcim.purchase');
    }

    const customerCode = typeof parsed.data.customerCode === 'string' ? parsed.data.customerCode : '';
    if (customerCode) {
      await rememberHelcimCustomer(session.userId, customerCode);
    }

    const keys = await grantOffer({
      userId: session.userId,
      offerKey: session.offerKey,
      source: 'helcim',
      cookies: cookiesFromRequest(request),
      helcimTransactionId: transactionId || null,
    });

    if (session.promoCode) {
      await recordPromoRedemption({
        code: session.promoCode,
        userId: session.userId,
        offerKey: session.offerKey,
        amountCents: session.amountCents,
        discountCents: session.discountCents ?? 0,
        ref: `helcim:${transactionId || session.checkoutToken}`,
      });
    }

    const response = NextResponse.json({
      ok: true,
      next: `${packagesPath()}?unlocked=1`,
    });
    const cookie = await entitlementCookieValue(session.userId, keys);
    applyEntitlementCookie(response, cookie, request.nextUrl.protocol === 'https:');
    clearHelcimCheckoutCookie(response, request.nextUrl.protocol === 'https:');
    return response;
  } catch (err) {
    return apiError(err, '[api/billing/complete] POST');
  }
}
