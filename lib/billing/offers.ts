import { missingRelation } from '@/lib/apiError';
import { BILLING_OFFERS, type BillingOffer } from '@/lib/billing/catalog';
import { supabaseServer } from '@/lib/supabaseClient';

export type EffectiveOffer = BillingOffer & { active: boolean; basePriceCents: number };

export type OfferOverrideRow = {
  offer_key: string;
  price_cents: number | null;
  active: boolean | null;
  title: string | null;
  summary: string | null;
  badge: string | null;
  featured: boolean | null;
};

const CACHE_MS = 30_000;
let cached: { at: number; value: EffectiveOffer[] } | null = null;

export function applyOverrides(rows: OfferOverrideRow[]): EffectiveOffer[] {
  const byKey = new Map(rows.map((row) => [row.offer_key, row]));
  return BILLING_OFFERS.map((offer) => {
    const row = byKey.get(offer.key);
    const included = offer.kind === 'included';
    return {
      ...offer,
      basePriceCents: offer.priceCents,
      priceCents: !included && typeof row?.price_cents === 'number' ? row.price_cents : offer.priceCents,
      title: row?.title?.trim() || offer.title,
      summary: row?.summary?.trim() || offer.summary,
      badge: row?.badge?.trim() || offer.badge,
      featured: typeof row?.featured === 'boolean' ? row.featured : offer.featured,
      active: included || row?.active !== false,
    };
  });
}

/** Catalog with admin overrides applied, cached for 30 seconds. */
export async function getEffectiveOffers(): Promise<EffectiveOffer[]> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;
  const { data, error } = await supabaseServer
    .from('offer_overrides')
    .select('offer_key, price_cents, active, title, summary, badge, featured');
  if (error && !missingRelation(error)) console.error('[billing] offer overrides:', error.message);
  const value = applyOverrides(error ? [] : ((data ?? []) as OfferOverrideRow[]));
  cached = { at: Date.now(), value };
  return value;
}

export async function getEffectiveOffer(key: string): Promise<EffectiveOffer | undefined> {
  return (await getEffectiveOffers()).find((offer) => offer.key === key);
}

export function clearOfferCache() {
  cached = null;
}

// ---------------------------------------------------------------------------
// Promo codes
// ---------------------------------------------------------------------------

export type PromoCode = {
  code: string;
  description: string;
  percentOff: number | null;
  amountOffCents: number | null;
  offerKeys: string[];
  maxRedemptions: number | null;
  expiresAt: string | null;
  active: boolean;
  createdAt: string;
  redemptions: number;
};

export const PROMO_COLUMNS =
  'code, description, percent_off, amount_off_cents, offer_keys, max_redemptions, expires_at, active, created_at';

export function promoFromRow(row: Record<string, unknown>, redemptions = 0): PromoCode {
  return {
    code: String(row.code),
    description: String(row.description ?? ''),
    percentOff: typeof row.percent_off === 'number' ? row.percent_off : null,
    amountOffCents: typeof row.amount_off_cents === 'number' ? row.amount_off_cents : null,
    offerKeys: Array.isArray(row.offer_keys) ? row.offer_keys.map(String) : [],
    maxRedemptions: typeof row.max_redemptions === 'number' ? row.max_redemptions : null,
    expiresAt: typeof row.expires_at === 'string' ? row.expires_at : null,
    active: row.active !== false,
    createdAt: String(row.created_at ?? ''),
    redemptions,
  };
}

export function normalizePromoCode(value: unknown): string {
  return typeof value === 'string' ? value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32) : '';
}

export function discountLabel(promo: Pick<PromoCode, 'percentOff' | 'amountOffCents'>): string {
  if (promo.percentOff) return `${promo.percentOff}% off`;
  if (promo.amountOffCents) return `$${(promo.amountOffCents / 100).toFixed(promo.amountOffCents % 100 ? 2 : 0)} off`;
  return '';
}

export type PromoQuote =
  | { ok: true; code: string; label: string; amountCents: number; discountCents: number }
  | { ok: false; error: string };

/** Checks a code against an offer and member. Does not record anything. */
export async function quotePromo(rawCode: unknown, offer: BillingOffer, userId: string): Promise<PromoQuote> {
  const code = normalizePromoCode(rawCode);
  if (!code) return { ok: false, error: 'Enter a promo code.' };

  const { data, error } = await supabaseServer.from('promo_codes').select(PROMO_COLUMNS).eq('code', code).maybeSingle();
  if (error) {
    if (missingRelation(error)) return { ok: false, error: 'Promo codes are not available right now.' };
    console.error('[billing] promo lookup:', error.message);
    return { ok: false, error: 'Could not check that code.' };
  }
  if (!data) return { ok: false, error: 'That code is not valid.' };

  const promo = promoFromRow(data);
  if (!promo.active) return { ok: false, error: 'That code is no longer active.' };
  if (promo.expiresAt && Date.parse(promo.expiresAt) <= Date.now()) {
    return { ok: false, error: 'That code has expired.' };
  }
  if (promo.offerKeys.length > 0 && !promo.offerKeys.includes(offer.key)) {
    return { ok: false, error: `That code does not apply to ${offer.title}.` };
  }

  const [{ count }, { data: mine }] = await Promise.all([
    supabaseServer.from('promo_redemptions').select('id', { count: 'exact', head: true }).eq('code', code),
    supabaseServer.from('promo_redemptions').select('id').eq('code', code).eq('user_id', userId).maybeSingle(),
  ]);
  if (mine) return { ok: false, error: 'You have already used that code.' };
  if (promo.maxRedemptions && (count ?? 0) >= promo.maxRedemptions) {
    return { ok: false, error: 'That code has been fully used.' };
  }

  const discount = promo.percentOff
    ? Math.round((offer.priceCents * promo.percentOff) / 100)
    : Math.min(promo.amountOffCents ?? 0, offer.priceCents);
  return {
    ok: true,
    code,
    label: discountLabel(promo),
    amountCents: Math.max(0, offer.priceCents - discount),
    discountCents: discount,
  };
}

export async function recordPromoRedemption(input: {
  code: string;
  userId: string;
  offerKey: string;
  amountCents: number;
  discountCents: number;
  ref: string;
}): Promise<void> {
  const code = normalizePromoCode(input.code);
  if (!code) return;
  const { error } = await supabaseServer.from('promo_redemptions').upsert(
    {
      code,
      user_id: input.userId,
      offer_key: input.offerKey,
      amount_cents: input.amountCents,
      discount_cents: input.discountCents,
      ref: input.ref,
    },
    { onConflict: 'ref', ignoreDuplicates: true }
  );
  if (error && error.code !== '23505' && !missingRelation(error)) {
    console.error('[billing] promo redemption:', error.message);
  }
}
