'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Typography } from '@heroui/react';
import UserPageShell from '@/components/layout/UserPageShell';
import { PlanPicker } from '@/components/billing/PlanPicker';
import { beginPaidCheckout, type CheckoutStart } from '@/components/billing/startCheckout';
import { PromoCodeField, type AppliedPromo } from '@/components/billing/PromoCodeField';
import { getOffer, offerFromPublic, type BillingOffer, type PublicOffer } from '@/lib/billing/catalog';

type OfferRow = PublicOffer & { entitled: boolean };

type OffersPayload = {
  provider?: 'helcim' | 'stripe' | 'demo';
  helcim?: boolean;
  stripe: boolean;
  demo: boolean;
  role: string;
  offers: OfferRow[];
  error?: string;
};

function bannerFromQuery(params: URLSearchParams): string | null {
  if (params.get('unlocked') === '1') return 'That lesson is open on this account.';
  if (params.get('checkout') === 'cancelled') return 'Checkout was cancelled. Nothing was charged.';
  if (params.get('checkout') === 'error') return 'Checkout could not be finished. Try again.';
  return null;
}

function offersFromPayload(rows: OfferRow[]): BillingOffer[] {
  return rows.map((row) => offerFromPublic(row));
}

export default function MemberPackages() {
  const searchParams = useSearchParams();
  const moduleSlug = searchParams.get('module');
  const [payload, setPayload] = useState<OffersPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [promo, setPromo] = useState<AppliedPromo | null>(null);
  const banner = bannerFromQuery(searchParams);

  useEffect(() => {
    const controller = new AbortController();
    const query = moduleSlug ? `?module=${encodeURIComponent(moduleSlug)}` : '';
    void fetch(`/api/billing/offers${query}`, { signal: controller.signal })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as OffersPayload;
        if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Could not load this page.');
        setPayload(data);
      })
      .catch((err) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Could not load this page.');
      });
    return () => controller.abort();
  }, [moduleSlug]);

  const moduleTitle = useMemo(() => {
    if (!moduleSlug) return null;
    return getOffer(`module-${moduleSlug}`)?.title ?? moduleSlug;
  }, [moduleSlug]);

  const startCheckout = async (offerKey: string) => {
    setBusyKey(offerKey);
    setError(null);
    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          offerKey,
          moduleSlug,
          ...(promo?.offers.some((offer) => offer.key === offerKey) ? { promoCode: promo.code } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as CheckoutStart;
      if (!res.ok) {
        throw new Error(typeof data.error === 'string' ? data.error : 'Could not start checkout.');
      }
      await beginPaidCheckout(data);
    } catch (err) {
      setBusyKey(null);
      setError(err instanceof Error ? err.message : 'Could not start checkout.');
    }
  };

  const entitledKeys = payload?.offers.filter((row) => row.entitled).map((row) => row.key) ?? [];

  return (
    <UserPageShell wide="75">
      {banner ? (
        <p className="text-sm text-muted" role="status">
          {banner}
        </p>
      ) : null}

      {moduleSlug ? (
        <div className="flex max-w-lg flex-col gap-2">
          <Typography type="h3" weight="normal">
            {moduleTitle ?? 'This lesson'} is not open yet
          </Typography>
          <Typography type="body" color="muted">
            Foundation, journal, and practice stay available. Choose Sleep, Life Transitions, or
            Everything to continue.
          </Typography>
        </div>
      ) : null}

      {payload?.demo ? (
        <Typography type="body-sm" color="muted">
          Demo checkout is on. Continue does not charge a card.
        </Typography>
      ) : null}

      {payload?.role === 'admin' ? (
        <Typography type="body-sm" color="muted">
          Admin accounts can open every lesson.
        </Typography>
      ) : null}

      {error ? (
        <Typography type="body-sm" className="text-danger">
          {error}
        </Typography>
      ) : null}

      {payload && payload.role !== 'admin' ? <PromoCodeField applied={promo} onChange={setPromo} /> : null}

      {payload ? (
        <PlanPicker
          variant="account"
          offers={offersFromPayload(payload.offers)}
          heading={moduleSlug ? undefined : 'Access'}
          intro={moduleSlug ? undefined : 'Add a lesson, or open all of them.'}
          highlightSlug={moduleSlug}
          entitledKeys={entitledKeys}
          onSelect={(key) => void startCheckout(key)}
          busyKey={busyKey}
          layout="tiers"
        />
      ) : null}
    </UserPageShell>
  );
}
