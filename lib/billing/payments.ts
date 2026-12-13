import { missingRelation } from '@/lib/apiError';
import { getOffer } from '@/lib/billing/catalog';
import { supabaseServer } from '@/lib/supabaseClient';

export type LedgerStatus = 'paid' | 'granted' | 'expired' | 'open' | 'failed' | 'refunded';

export type LedgerRow = {
  key: string;
  title: string;
  kind: string;
  reference: string | null;
  at: string | null;
  amountCents: number;
  status: LedgerStatus;
  source: string | null;
};

function missing(error: { code?: string; message?: string } | null): boolean {
  return Boolean(error && missingRelation(error));
}

export async function recordPayment(input: {
  userId: string;
  offerKey: string;
  amountCents: number;
  status: 'failed' | 'refunded';
  source?: string | null;
}): Promise<{ ok: true; recorded: boolean } | { error: string }> {
  const { error } = await supabaseServer.from('billing_payments').insert({
    user_id: input.userId,
    offer_key: input.offerKey,
    amount_cents: Math.max(0, Math.round(input.amountCents)),
    status: input.status,
    source: input.source ?? null,
  });
  if (!error) return { ok: true, recorded: true };
  if (missing(error)) return { ok: true, recorded: false };
  return { error: 'Could not record that payment.' };
}

export async function listPaymentRows(userId: string): Promise<LedgerRow[]> {
  const { data, error } = await supabaseServer
    .from('billing_payments')
    .select('id, offer_key, amount_cents, status, source, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error || !data) return [];
  return data.flatMap((row) => {
    const offer = getOffer(typeof row.offer_key === 'string' ? row.offer_key : '');
    const status = row.status === 'refunded' ? 'refunded' : row.status === 'failed' ? 'failed' : null;
    if (!offer || !status) return [];
    return [
      {
        key: `payment-${row.id}`,
        title: offer.title,
        kind: offer.kind === 'bundle' ? 'Bundle' : 'Lesson',
        reference: null,
        at: typeof row.created_at === 'string' ? row.created_at : null,
        amountCents: typeof row.amount_cents === 'number' ? row.amount_cents : offer.priceCents,
        status,
        source: typeof row.source === 'string' ? row.source : null,
      },
    ];
  });
}

export function receiptText(input: { title: string; amountCents: number; at: string | null; status: string }): string {
  const amount = (input.amountCents / 100).toLocaleString(undefined, { style: 'currency', currency: 'USD' });
  const when = input.at
    ? new Date(input.at).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })
    : 'today';
  return [`Living with Deliberate Intention receipt`, ``, input.title, `Amount: ${amount}`, `Status: ${input.status}`, `Date: ${when}`].join('\n');
}
