import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import type Stripe from 'stripe';
import {
  grantOffer,
  rememberBillingEvent,
  rememberHelcimCustomer,
  rememberStripeCustomer,
} from '@/lib/billing/access';
import {
  fetchHelcimCardTransaction,
  helcimPaymentApproved,
  parseHelcimInvoiceNumber,
  verifyHelcimWebhookSignature,
} from '@/lib/billing/helcim';
import { getStripe, stripeWebhookSecret } from '@/lib/billing/stripe';
import { recordStripePromo } from '@/lib/billing/stripePromo';

async function handleHelcimWebhook(raw: string, request: NextRequest): Promise<NextResponse> {
  if (!verifyHelcimWebhookSignature(raw, request.headers)) {
    return NextResponse.json({ error: 'Invalid signature.' }, { status: 400 });
  }

  const body = JSON.parse(raw) as { id?: string; type?: string };
  if (body.type && body.type !== 'cardTransaction') {
    return NextResponse.json({ received: true });
  }
  const transactionId = typeof body.id === 'string' ? body.id : '';
  if (!transactionId) return NextResponse.json({ received: true });

  const fresh = await rememberBillingEvent(`helcim:${transactionId}`, 'helcim.cardTransaction');
  if (!fresh) return NextResponse.json({ received: true });

  const transaction = await fetchHelcimCardTransaction(transactionId);
  if (!transaction) return NextResponse.json({ received: true });
  if (!helcimPaymentApproved(transaction)) return NextResponse.json({ received: true });

  const invoiceNumber = typeof transaction.invoiceNumber === 'string' ? transaction.invoiceNumber : '';
  const parsed = parseHelcimInvoiceNumber(invoiceNumber);
  if (!parsed) return NextResponse.json({ received: true });

  const customerCode = typeof transaction.customerCode === 'string' ? transaction.customerCode : '';
  if (customerCode) {
    await rememberHelcimCustomer(parsed.userId, customerCode);
  }

  await grantOffer({
    userId: parsed.userId,
    offerKey: parsed.offerKey,
    source: 'helcim',
    helcimTransactionId: transactionId,
  });

  return NextResponse.json({ received: true });
}

async function handleStripeWebhook(raw: string, request: NextRequest): Promise<NextResponse> {
  const stripe = getStripe();
  const webhookSecret = stripeWebhookSecret();
  if (!stripe || !webhookSecret) {
    return NextResponse.json({ error: 'Webhook is not configured.' }, { status: 503 });
  }

  const signature = request.headers.get('stripe-signature');
  if (!signature) {
    return NextResponse.json({ error: 'Missing signature.' }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(raw, signature, webhookSecret);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[api/billing/webhook] Stripe signature:', message);
    return NextResponse.json({ error: 'Invalid signature.' }, { status: 400 });
  }

  const fresh = await rememberBillingEvent(event.id, event.type);
  if (!fresh) return NextResponse.json({ received: true });

  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const session = event.data.object as Stripe.Checkout.Session;
    const userId =
      (typeof session.metadata?.userId === 'string' && session.metadata.userId) ||
      (typeof session.client_reference_id === 'string' ? session.client_reference_id : '');
    const offerKey = typeof session.metadata?.offerKey === 'string' ? session.metadata.offerKey : '';
    if (userId && offerKey) {
      if (typeof session.customer === 'string') {
        await rememberStripeCustomer(userId, session.customer);
      }
      await grantOffer({
        userId,
        offerKey,
        source: 'stripe',
        stripeCheckoutSessionId: session.id,
        stripeSubscriptionId: typeof session.subscription === 'string' ? session.subscription : null,
      });
      await recordStripePromo(session, userId, offerKey);
    }
  }

  return NextResponse.json({ received: true });
}

export async function POST(request: NextRequest) {
  const raw = await request.text();
  try {
    if (request.headers.get('webhook-signature')) {
      return await handleHelcimWebhook(raw, request);
    }
    if (request.headers.get('stripe-signature')) {
      return await handleStripeWebhook(raw, request);
    }
    return NextResponse.json({ error: 'Missing signature.' }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[api/billing/webhook] handler:', message);
    return NextResponse.json({ error: 'Webhook handler failed.' }, { status: 500 });
  }
}
