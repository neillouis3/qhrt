import type { ReactNode } from 'react';
import { Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Tick02Icon } from '@hugeicons/core-free-icons';
import { bundleSavingsCents, type BillingOffer } from '@/lib/billing/catalog';

const LEADS: Record<string, string> = {
  included: 'Includes',
  'module-sleep': 'Everything in Foundation, and',
  'module-life-transitions': 'Everything in Foundation, and',
  program: 'Everything in Sleep and Life Transitions, and',
};

const TAGLINES: Record<string, string> = {
  program: 'Every module now, and the ones we add later',
};

function priceLabel(offer: BillingOffer) {
  if (offer.priceCents <= 0) return { amount: '$0', note: 'with your account' };
  return { amount: `$${Math.round(offer.priceCents / 100)}`, note: 'one payment' };
}

function FeatureList({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {items.map((detail) => (
        <li key={detail} className="flex items-start gap-2">
          <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2} className="mt-0.5 shrink-0" />
          <Typography type="body-sm">{detail}</Typography>
        </li>
      ))}
    </ul>
  );
}

/** The plan column used on /pricing, shared so other package boards stay in the same style. */
export function OfferPlanCard({
  offer,
  action,
  emphasized = false,
}: {
  offer: BillingOffer;
  action: ReactNode;
  /** Overrides the featured treatment. Leave unset to follow the offer. */
  emphasized?: boolean;
}) {
  const featured = emphasized ?? offer.featured === true;
  const price = priceLabel(offer);
  const tagline = TAGLINES[offer.key];

  return (
    <div
      className={`flex h-full flex-col gap-6 rounded-2xl p-6 ${
        featured ? 'bg-brand/8 ring-1 ring-brand/25' : 'bg-default/30'
      }`}
    >
      <div className="flex min-h-28 flex-col gap-2">
        <div className="flex items-center gap-2">
          <Typography type="body" weight="medium">
            {offer.title}
          </Typography>
          {featured ? (
            <span className="rounded-full bg-brand/12 px-2 py-0.5 text-xs text-brand">Full program</span>
          ) : null}
        </div>
        {tagline ? (
          <Typography type="body-sm" weight="medium" className="leading-5">
            {tagline}
          </Typography>
        ) : (
          <Typography type="body-sm" color="muted" className="leading-5">
            {offer.summary}
          </Typography>
        )}
        <Typography type="body-sm" color="muted" className="mt-auto">
          <span className="text-foreground">{price.amount}</span> {price.note}
        </Typography>
      </div>

      {action}

      <div className="flex flex-col gap-3">
        <Typography type="body-xs" weight="medium">
          {LEADS[offer.key] ?? 'Includes'}
        </Typography>
        <FeatureList items={offer.details} />
      </div>
    </div>
  );
}

/** The bundle card used on /pricing. */
export function OfferBundleCard({ offer, action }: { offer: BillingOffer; action: ReactNode }) {
  const savings = bundleSavingsCents(offer);

  return (
    <div className="flex h-full flex-col gap-5 rounded-2xl bg-default/30 p-6">
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <Typography type="body" weight="medium">
            {offer.title}
          </Typography>
          {savings ? (
            <span className="shrink-0 rounded-full bg-brand/12 px-2 py-0.5 text-xs text-brand">
              {`Save $${Math.round(savings / 100)}`}
            </span>
          ) : null}
        </div>
        <Typography type="body-sm" color="muted" className="leading-5">
          {offer.summary}
        </Typography>
      </div>
      <Typography type="body-sm" color="muted">
        <span className="text-2xl tracking-tight text-foreground">{`$${Math.round(offer.priceCents / 100)}`}</span> one
        payment
      </Typography>
      <FeatureList items={offer.details} />
      <div className="mt-auto">{action}</div>
    </div>
  );
}
