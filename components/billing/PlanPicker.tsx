'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, Typography, buttonVariants } from '@heroui/react';
import { OfferBundleCard, OfferPlanCard } from '@/components/billing/OfferCards';
import { OfferModal } from '@/components/billing/OfferModal';
import { useSession } from '@/hooks/useSession';
import {
  BILLING_OFFERS,
  coreOffers,
  formatOfferPrice,
  isThemedBundle,
  lessonsOfferPath,
  themedBundles,
  type BillingOffer,
} from '@/lib/billing/catalog';

function visiblePlans(offers: BillingOffer[]) {
  const paid = offers.filter((offer) => offer.kind !== 'included');
  const featured = paid.filter((offer) => offer.featured);
  const rest = paid.filter((offer) => !offer.featured);
  return [...featured, ...rest];
}

function offerHref(offer: BillingOffer) {
  const slug = offer.unlocks.find((item) => item !== '*');
  if (slug) return `/modules/${slug}`;
  return '/lessons';
}

function continueHref(offer: BillingOffer) {
  const slug = offer.unlocks.find((item) => item !== '*');
  if (slug) return `/packages?module=${encodeURIComponent(slug)}`;
  return '/packages';
}

function tierActionLabel(offer: BillingOffer, account: boolean, owned: boolean) {
  if (account) {
    if (owned) return 'Open';
    if (offer.featured) return 'Get Everything';
    if (isThemedBundle(offer)) return `Get ${offer.title}`;
    return offer.kind === 'included' ? 'Get started' : `Add ${offer.title}`;
  }
  if (offer.kind === 'included') return 'Get started';
  if (offer.featured) return 'Get Everything';
  if (isThemedBundle(offer)) return `Get ${offer.title}`;
  return `Add ${offer.title}`;
}

function TierCard({
  offer,
  account,
  owned,
  signedIn,
  emphasized,
  busy,
  disabled,
  onOpen,
}: {
  offer: BillingOffer;
  account?: boolean;
  owned?: boolean;
  signedIn?: boolean;
  emphasized?: boolean;
  busy?: boolean;
  disabled?: boolean;
  onOpen: () => void;
}) {
  const currentPlan = !account && offer.kind === 'included' && signedIn;
  const primary = !owned && !currentPlan && emphasized === true;
  const action = (
    <Button
      size="sm"
      variant={currentPlan ? 'tertiary' : primary ? 'primary' : 'outline'}
      className="w-full"
      isPending={busy}
      isDisabled={disabled || currentPlan}
      onPress={onOpen}
    >
      {currentPlan ? 'Current plan' : tierActionLabel(offer, Boolean(account), Boolean(owned))}
    </Button>
  );

  return (
    <li className="h-full">
      {isThemedBundle(offer) ? (
        <OfferBundleCard offer={offer} action={action} />
      ) : (
        <OfferPlanCard offer={offer} action={action} emphasized={emphasized} />
      )}
    </li>
  );
}

export function PlanPicker({
  variant,
  offers = BILLING_OFFERS,
  highlightSlug,
  entitledKeys,
  heading,
  intro,
  onSelect,
  busyKey,
  layout = 'list',
  moreHref,
  moreLabel,
}: {
  variant: 'marketing' | 'account';
  offers?: BillingOffer[];
  highlightSlug?: string | null;
  entitledKeys?: Iterable<string>;
  heading?: string;
  intro?: string;
  onSelect?: (offerKey: string) => void;
  busyKey?: string | null;
  layout?: 'list' | 'tiers';
  moreHref?: string;
  moreLabel?: string;
}) {
  const router = useRouter();
  const { session } = useSession();
  const signedIn = Boolean(session);
  const entitled = new Set(entitledKeys ?? []);
  const plans = layout === 'tiers' ? offers : visiblePlans(offers);
  const [guestOffer, setGuestOffer] = useState<BillingOffer | null>(null);

  const openTier = (offer: BillingOffer) => {
    if (variant === 'account') {
      if (entitled.has(offer.key)) {
        router.push(offerHref(offer));
        return;
      }
      onSelect?.(offer.key);
      return;
    }
    if (signedIn) {
      router.push(lessonsOfferPath(offer.key));
      return;
    }
    setGuestOffer(offer);
  };

  if (layout === 'tiers') {
    const tierCard = (offer: BillingOffer) => (
      <TierCard
        key={offer.key}
        offer={offer}
        account={variant === 'account'}
        owned={entitled.has(offer.key)}
        signedIn={signedIn}
        emphasized={
          highlightSlug
            ? offer.unlocks.includes(highlightSlug) && offer.kind === 'module'
            : offer.featured === true
        }
        busy={busyKey === offer.key}
        disabled={Boolean(busyKey)}
        onOpen={() => openTier(offer)}
      />
    );
    const bundles = themedBundles(plans);

    return (
      <section id="pricing" className="flex scroll-mt-[var(--app-navbar-height)] flex-col gap-12">
        {heading || intro || (moreHref && moreLabel) ? (
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            {heading || intro ? (
              <div className="flex max-w-xl flex-col gap-2">
                {heading ? (
                  <Typography type="h3" weight="normal">
                    {heading}
                  </Typography>
                ) : null}
                {intro ? (
                  <Typography type="body" color="muted">
                    {intro}
                  </Typography>
                ) : null}
              </div>
            ) : null}
            {moreHref && moreLabel ? (
              <Link href={moreHref} className="text-sm text-foreground underline-offset-4 hover:underline">
                {moreLabel}
              </Link>
            ) : null}
          </div>
        ) : null}

        <ul className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 2xl:grid-cols-4">
          {coreOffers(plans).map(tierCard)}
        </ul>

        {bundles.length > 0 ? (
          <div className="flex flex-col gap-6">
            <div className="flex max-w-xl flex-col gap-2">
              <Typography type="h3" weight="normal" className="tracking-tight">
                Bundles
              </Typography>
              <Typography type="body" color="muted">
                Modules grouped around what you are going through. One payment for the set.
              </Typography>
            </div>
            <ul className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 2xl:grid-cols-3">
              {bundles.map(tierCard)}
            </ul>
          </div>
        ) : null}

        <OfferModal offer={guestOffer} mode="guest" onClose={() => setGuestOffer(null)} />
      </section>
    );
  }

  return (
    <section id="pricing" className="flex scroll-mt-[var(--app-navbar-height)] flex-col gap-10">
      {heading || intro ? (
        <div className="flex max-w-lg flex-col gap-3">
          {heading ? (
            <Typography type="h4" weight="normal">
              {heading}
            </Typography>
          ) : null}
          {intro ? (
            <Typography type="body" color="muted">
              {intro}
            </Typography>
          ) : null}
          <Typography type="body-sm" color="muted">
            Foundation, journal, and practice stay open with your account.
          </Typography>
        </div>
      ) : null}

      <ul className="flex flex-col">
        {plans.map((offer, index) => {
          const highlighted = highlightSlug
            ? offer.unlocks.includes(highlightSlug) && offer.kind !== 'bundle'
            : offer.featured === true;
          const owned = entitled.has(offer.key);
          const price = formatOfferPrice(offer);

          return (
            <li
              key={offer.key}
              className={`flex flex-col gap-6 border-t border-foreground/10 py-8 sm:flex-row sm:items-end sm:justify-between sm:gap-10 ${
                index === plans.length - 1 ? 'border-b' : ''
              }`}
            >
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <Typography type="h4" weight="normal" className="tracking-tight">
                    {offer.title}
                  </Typography>
                  <span className="text-2xl font-normal tracking-tight text-foreground">{price}</span>
                </div>
                <Typography type="body-sm" color="muted" className="max-w-md">
                  {offer.summary}
                </Typography>
              </div>

              <div className="shrink-0">
                {variant === 'marketing' ? (
                  signedIn ? (
                    <Link
                      href={owned ? offerHref(offer) : continueHref(offer)}
                      className={buttonVariants({
                        size: 'sm',
                        variant: highlighted || (!highlightSlug && offer.featured) ? 'primary' : 'outline',
                      })}
                    >
                      {owned ? 'Open' : 'Continue'}
                    </Link>
                  ) : null
                ) : owned ? (
                  <Link href={offerHref(offer)} className={buttonVariants({ size: 'sm', variant: 'outline' })}>
                    Open
                  </Link>
                ) : (
                  <Button
                    size="sm"
                    variant={highlighted || (!highlightSlug && offer.featured) ? 'primary' : 'outline'}
                    isPending={busyKey === offer.key}
                    isDisabled={Boolean(busyKey)}
                    onPress={() => onSelect?.(offer.key)}
                  >
                    Continue
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {variant === 'marketing' && !signedIn ? (
        <div>
          <Link href="/signup" className={buttonVariants({ size: 'sm', variant: 'primary' })}>
            Create an account
          </Link>
        </div>
      ) : null}
    </section>
  );
}
