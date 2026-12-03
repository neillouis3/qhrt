import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { logAdminAction, requireOwner } from '@/lib/adminAccess';
import { grantOffer } from '@/lib/billing/access';
import { getOffer } from '@/lib/billing/catalog';
import { receiptText, recordPayment } from '@/lib/billing/payments';
import { supabaseServer } from '@/lib/supabaseClient';

async function setProgramAccess(userId: string, open: boolean) {
  const { data } = await supabaseServer.auth.admin.getUserById(userId);
  const meta = (data.user?.user_metadata ?? {}) as Record<string, unknown>;
  await supabaseServer.auth.admin.updateUserById(userId, {
    user_metadata: { ...meta, program_access: open },
  });
}

export async function POST(request: NextRequest, context: { params: Promise<{ userId: string }> }) {
  const actor = await requireOwner(request);
  if (actor instanceof NextResponse) return actor;

  const { userId } = await context.params;
  const body = (await request.json().catch(() => ({}))) as {
    offerKey?: string;
    action?: string;
    amountCents?: number;
  };
  const offer = getOffer(body.offerKey ?? '');
  if (!userId || !offer || offer.kind === 'included') {
    return NextResponse.json({ error: 'Choose a package.' }, { status: 400 });
  }

  if (body.action === 'failed') {
    const amount = typeof body.amountCents === 'number' ? body.amountCents : offer.priceCents;
    const recorded = await recordPayment({
      userId,
      offerKey: offer.key,
      amountCents: amount,
      status: 'failed',
      source: 'admin',
    });
    if ('error' in recorded) return NextResponse.json({ error: recorded.error }, { status: 500 });
    await logAdminAction(actor.id, 'billing.failed', `Recorded a failed charge for ${offer.title}.`);
    return NextResponse.json({ ok: true, recorded: recorded.recorded });
  }

  if (body.action === 'receipt') {
    const { data } = await supabaseServer.auth.admin.getUserById(userId);
    const email = data.user?.email ?? '';
    const amount = typeof body.amountCents === 'number' ? body.amountCents : offer.priceCents;
    const text = receiptText({
      title: offer.title,
      amountCents: amount,
      at: new Date().toISOString(),
      status: 'Paid',
    });
    await logAdminAction(actor.id, 'billing.receipt', `Prepared a receipt for ${offer.title}.`);
    return NextResponse.json({ ok: true, email, text });
  }

  await grantOffer({ userId, offerKey: offer.key, source: 'grant' });
  if (offer.key === 'program') await setProgramAccess(userId, true);
  await logAdminAction(actor.id, 'billing.grant', `Granted ${offer.title}.`);
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ userId: string }> }) {
  const actor = await requireOwner(request);
  if (actor instanceof NextResponse) return actor;

  const { userId } = await context.params;
  const url = new URL(request.url);
  const offerKey = url.searchParams.get('offer')?.trim() ?? '';
  const refund = url.searchParams.get('action') === 'refund';
  const offer = getOffer(offerKey);
  if (!userId || !offer || offer.kind === 'included') {
    return NextResponse.json({ error: 'Choose a package to remove.' }, { status: 400 });
  }

  let recorded = true;
  if (refund) {
    const payment = await recordPayment({
      userId,
      offerKey: offer.key,
      amountCents: offer.priceCents,
      status: 'refunded',
      source: 'admin',
    });
    if ('error' in payment) return NextResponse.json({ error: payment.error }, { status: 500 });
    recorded = payment.recorded;
  }

  const { error } = await supabaseServer
    .from('billing_entitlements')
    .delete()
    .eq('user_id', userId)
    .eq('offer_key', offer.key);
  if (error) {
    return NextResponse.json({ error: 'Could not remove that package.' }, { status: 500 });
  }
  if (offer.key === 'program') await setProgramAccess(userId, false);
  await logAdminAction(
    actor.id,
    refund ? 'billing.refund' : 'billing.revoke',
    refund ? `Refunded ${offer.title} and removed access.` : `Removed access to ${offer.title}.`
  );
  return NextResponse.json({ ok: true, recorded });
}
