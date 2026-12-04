import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { logAdminAction, requireOwner } from '@/lib/adminAccess';
import { apiError, missingRelation, schemaMissingResponse } from '@/lib/apiError';
import { BILLING_OFFERS, formatOfferPrice } from '@/lib/billing/catalog';
import {
  applyOverrides,
  clearOfferCache,
  discountLabel,
  normalizePromoCode,
  PROMO_COLUMNS,
  promoFromRow,
  type OfferOverrideRow,
} from '@/lib/billing/offers';
import { supabaseServer } from '@/lib/supabaseClient';

const SCHEMA_FILE = 'supabase/040_pricing.sql';

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().slice(0, max);
  return trimmed || null;
}

export async function GET(request: NextRequest) {
  const admin = await requireOwner(request);
  if (admin instanceof NextResponse) return admin;

  try {
    const [overrides, promos, redemptions] = await Promise.all([
      supabaseServer
        .from('offer_overrides')
        .select('offer_key, price_cents, active, title, summary, badge, featured, updated_at'),
      supabaseServer.from('promo_codes').select(PROMO_COLUMNS).order('created_at', { ascending: false }),
      supabaseServer.from('promo_redemptions').select('code, discount_cents'),
    ]);
    const schemaMissing = [overrides.error, promos.error, redemptions.error].some(
      (error) => error && missingRelation(error)
    );
    const failure = [overrides.error, promos.error, redemptions.error].find(
      (error) => error && !missingRelation(error)
    );
    if (failure) return apiError(failure, '[api/admin/pricing] GET');

    const overrideRows = (overrides.data ?? []) as (OfferOverrideRow & { updated_at: string })[];
    const effective = applyOverrides(overrideRows);
    const counts = new Map<string, { uses: number; discount: number }>();
    for (const row of redemptions.data ?? []) {
      const entry = counts.get(row.code) ?? { uses: 0, discount: 0 };
      entry.uses += 1;
      entry.discount += Number(row.discount_cents) || 0;
      counts.set(row.code, entry);
    }

    return NextResponse.json({
      schemaMissing,
      offers: effective.map((offer) => {
        const base = BILLING_OFFERS.find((item) => item.key === offer.key)!;
        const override = overrideRows.find((row) => row.offer_key === offer.key);
        return {
          key: offer.key,
          kind: offer.kind,
          title: offer.title,
          summary: offer.summary,
          badge: offer.badge ?? '',
          featured: offer.featured === true,
          active: offer.active,
          priceCents: offer.priceCents,
          price: formatOfferPrice(offer),
          base: {
            title: base.title,
            summary: base.summary,
            priceCents: base.priceCents,
            price: formatOfferPrice(base),
            featured: base.featured === true,
            badge: base.badge ?? '',
          },
          overridden: Boolean(override),
          updatedAt: override?.updated_at ?? null,
        };
      }),
      promos: (promos.data ?? []).map((row) => {
        const usage = counts.get(String(row.code));
        return { ...promoFromRow(row, usage?.uses ?? 0), discountGivenCents: usage?.discount ?? 0 };
      }),
    });
  } catch (err) {
    return apiError(err, '[api/admin/pricing] GET');
  }
}

/** Create a promo code. */
export async function POST(request: NextRequest) {
  const admin = await requireOwner(request);
  if (admin instanceof NextResponse) return admin;

  try {
    const body = await request.json().catch(() => ({}));
    const code = normalizePromoCode(body.code);
    if (code.length < 3) return NextResponse.json({ error: 'Codes need 3 to 32 letters or numbers.' }, { status: 400 });

    const percentOff = Number.isFinite(body.percentOff) ? Math.round(body.percentOff) : null;
    const amountOffCents = Number.isFinite(body.amountOffCents) ? Math.round(body.amountOffCents) : null;
    if (percentOff !== null && (percentOff < 1 || percentOff > 100)) {
      return NextResponse.json({ error: 'Percent off must be between 1 and 100.' }, { status: 400 });
    }
    if (amountOffCents !== null && amountOffCents <= 0) {
      return NextResponse.json({ error: 'Amount off must be more than zero.' }, { status: 400 });
    }
    if ((percentOff === null) === (amountOffCents === null)) {
      return NextResponse.json({ error: 'Choose a percent or an amount off.' }, { status: 400 });
    }

    const validKeys = new Set(BILLING_OFFERS.filter((offer) => offer.kind !== 'included').map((offer) => offer.key));
    const offerKeys: string[] = Array.isArray(body.offerKeys)
      ? body.offerKeys.filter((key: unknown): key is string => typeof key === 'string' && validKeys.has(key))
      : [];
    const maxRedemptions =
      Number.isFinite(body.maxRedemptions) && body.maxRedemptions > 0 ? Math.round(body.maxRedemptions) : null;
    const expiresAt =
      typeof body.expiresAt === 'string' && !Number.isNaN(Date.parse(body.expiresAt))
        ? new Date(body.expiresAt).toISOString()
        : null;

    const { data, error } = await supabaseServer
      .from('promo_codes')
      .insert({
        code,
        description: cleanText(body.description, 200) ?? '',
        percent_off: percentOff,
        amount_off_cents: amountOffCents,
        offer_keys: offerKeys,
        max_redemptions: maxRedemptions,
        expires_at: expiresAt,
        active: true,
        created_by: admin.id,
      })
      .select(PROMO_COLUMNS)
      .single();
    if (error) {
      if (missingRelation(error)) return schemaMissingResponse('Promo codes', SCHEMA_FILE);
      if (error.code === '23505') return NextResponse.json({ error: `${code} already exists.` }, { status: 409 });
      return apiError(error, '[api/admin/pricing] POST');
    }

    const promo = promoFromRow(data);
    void logAdminAction(admin.id, 'promo.create', `Created promo code ${code} (${discountLabel(promo)})`);
    return NextResponse.json({ promo: { ...promo, discountGivenCents: 0 } });
  } catch (err) {
    return apiError(err, '[api/admin/pricing] POST');
  }
}

/** `{ kind: 'offer', key, ... }` edits an offer; `{ kind: 'promo', code, active }` pauses a code. */
export async function PATCH(request: NextRequest) {
  const admin = await requireOwner(request);
  if (admin instanceof NextResponse) return admin;

  try {
    const body = await request.json().catch(() => ({}));

    if (body.kind === 'promo') {
      const code = normalizePromoCode(body.code);
      if (!code || typeof body.active !== 'boolean') {
        return NextResponse.json({ error: 'Missing code or status.' }, { status: 400 });
      }
      const { error } = await supabaseServer.from('promo_codes').update({ active: body.active }).eq('code', code);
      if (error) {
        if (missingRelation(error)) return schemaMissingResponse('Promo codes', SCHEMA_FILE);
        return apiError(error, '[api/admin/pricing] PATCH promo');
      }
      void logAdminAction(admin.id, 'promo.update', `${body.active ? 'Reactivated' : 'Paused'} promo code ${code}`);
      return NextResponse.json({ ok: true });
    }

    const base = BILLING_OFFERS.find((offer) => offer.key === body.key);
    if (!base) return NextResponse.json({ error: 'Unknown offer.' }, { status: 400 });
    const included = base.kind === 'included';

    const priceCents = Number.isFinite(body.priceCents) ? Math.round(body.priceCents) : null;
    if (!included && priceCents !== null && (priceCents < 100 || priceCents > 100_000_00)) {
      return NextResponse.json({ error: 'Price must be between $1 and $100,000.' }, { status: 400 });
    }

    const row = {
      offer_key: base.key,
      price_cents: included || priceCents === null || priceCents === base.priceCents ? null : priceCents,
      active: included ? true : body.active !== false,
      title: (() => {
        const title = cleanText(body.title, 60);
        return title && title !== base.title ? title : null;
      })(),
      summary: (() => {
        const summary = cleanText(body.summary, 240);
        return summary && summary !== base.summary ? summary : null;
      })(),
      badge: cleanText(body.badge, 24),
      featured: typeof body.featured === 'boolean' ? body.featured : null,
      updated_by: admin.id,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabaseServer.from('offer_overrides').upsert(row, { onConflict: 'offer_key' });
    if (error) {
      if (missingRelation(error)) return schemaMissingResponse('Pricing', SCHEMA_FILE);
      return apiError(error, '[api/admin/pricing] PATCH offer');
    }
    clearOfferCache();

    const [effective] = applyOverrides([row]).filter((offer) => offer.key === base.key);
    const parts = [
      `${formatOfferPrice(effective!)}`,
      effective!.active ? 'on sale' : 'off sale',
      effective!.featured ? 'featured' : null,
    ].filter(Boolean);
    void logAdminAction(admin.id, 'pricing.update', `Updated ${effective!.title}: ${parts.join(', ')}`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return apiError(err, '[api/admin/pricing] PATCH');
  }
}
