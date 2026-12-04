'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button, Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';
import Modal from '@/components/ui/Modal';
import { beginPaidCheckout, type CheckoutStart } from '@/components/billing/startCheckout';
import { useLiveOffers } from '@/hooks/useCatalogOffers';
import { coreOffers, formatOfferPrice, type BillingOffer } from '@/lib/billing/catalog';

const LEAD: Record<BillingOffer['kind'], string> = {
  included: 'With your account:',
  module: 'Everything in Foundation, and:',
  bundle: 'Everything in Sleep and Life Transitions, and:',
};

const PROMO_OFFERS = coreOffers();

function PlanCard({
  offer,
  owned,
  busy,
  disabled,
  onSelect,
}: {
  offer: BillingOffer;
  owned: boolean;
  busy: boolean;
  disabled: boolean;
  onSelect: () => void;
}) {
  const featured = offer.featured === true;
  const included = offer.kind === 'included';

  return (
    <div className="flex w-64 shrink-0 snap-start flex-col gap-5 rounded-2xl bg-default/40 p-5 sm:w-auto sm:min-w-0">
      <div className="flex min-h-6 items-center justify-between gap-2">
        <Typography type="body-sm" weight="medium">
          {offer.title}
        </Typography>
        {featured ? (
          <span className="rounded-full bg-brand/10 px-2.5 py-0.5 text-xs text-brand">Full program</span>
        ) : null}
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-3xl tracking-tight">{formatOfferPrice(offer)}</span>
        <Typography type="body-xs" color="muted">
          {included ? 'Always open' : 'One payment. No subscription.'}
        </Typography>
      </div>
      {owned || included ? (
        <Button size="sm" variant="tertiary" className="w-full" isDisabled>
          {included ? 'Your plan' : 'On your account'}
        </Button>
      ) : (
        <Button
          size="sm"
          variant={featured ? 'primary' : 'tertiary'}
          className="w-full"
          isPending={busy}
          isDisabled={disabled}
          onPress={onSelect}
        >
          {featured ? 'Open everything' : `Add ${offer.title}`}
        </Button>
      )}
      <div className="flex flex-col gap-3">
        <Typography type="body-xs" color="muted">
          {LEAD[offer.kind]}
        </Typography>
        <ul className="flex flex-col gap-2">
          {offer.details.map((detail) => (
            <li key={detail} className="flex items-start gap-2">
              <HugeiconsIcon
                icon={CheckmarkCircle02Icon}
                size={16}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0 text-brand"
              />
              <Typography type="body-sm">{detail}</Typography>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function BundlePromoModal() {
  const [open, setOpen] = useState(false);
  const [entitled, setEntitled] = useState<string[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const promoOffers = useLiveOffers(PROMO_OFFERS);

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/user/bundle-promo', { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) return;
        const body = (await response.json()) as { show?: boolean; entitled?: string[] };
        if (!body.show) return;
        setEntitled(Array.isArray(body.entitled) ? body.entitled : []);
        setOpen(true);
        void fetch('/api/user/bundle-promo', { method: 'POST' }).catch(() => undefined);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  const select = async (offer: BillingOffer) => {
    setBusyKey(offer.key);
    setError(null);
    try {
      const moduleSlug = offer.unlocks.find((item) => item !== '*') ?? null;
      const response = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ offerKey: offer.key, moduleSlug }),
      });
      const data = (await response.json().catch(() => ({}))) as CheckoutStart;
      if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Could not continue.');
      await beginPaidCheckout(data);
    } catch (err) {
      setBusyKey(null);
      setError(err instanceof Error ? err.message : 'Could not continue.');
    }
  };

  return (
    <Modal
      isOpen={open}
      onClose={() => setOpen(false)}
      title="Open more of QHRT"
      heading={false}
      size="lg"
      className="w-[min(72rem,calc(100vw-2rem))]! max-w-none!"
    >
      <div className="flex flex-col gap-6 pt-2">
        <div className="flex flex-col items-center gap-2 px-6 text-center">
          <Typography type="h3" weight="normal" className="tracking-tight">
            Open every module with one payment
          </Typography>
          <Typography type="body-sm" color="muted" className="max-w-xl">
            Everything includes Sleep, Life Transitions, and the modules we add later. Pay once and keep it.
          </Typography>
        </div>

        <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1 sm:grid sm:grid-cols-2 sm:overflow-visible lg:grid-cols-4">
          {promoOffers.map((offer) => (
            <PlanCard
              key={offer.key}
              offer={offer}
              owned={entitled.includes(offer.key)}
              busy={busyKey === offer.key}
              disabled={busyKey !== null}
              onSelect={() => void select(offer)}
            />
          ))}
        </div>

        {error ? (
          <Typography type="body-sm" className="text-danger" role="alert">
            {error}
          </Typography>
        ) : null}

        <div className="flex flex-col items-center gap-2 text-center">
          <Link href="/packages" onClick={() => setOpen(false)} className="text-sm text-muted hover:text-foreground">
            Compare access options
          </Link>
          <Typography type="body-xs" color="muted" className="max-w-2xl">
            Prices are in USD and do not include applicable taxes. Foundation, your journal, and practice stay open on
            every plan.
          </Typography>
        </div>
      </div>
    </Modal>
  );
}
