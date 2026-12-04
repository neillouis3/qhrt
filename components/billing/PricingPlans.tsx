'use client';

import { Fragment, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Accordion, Button, Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDown01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { OfferBundleCard, OfferPlanCard } from '@/components/billing/OfferCards';
import { OfferModal } from '@/components/billing/OfferModal';
import { useSession } from '@/hooks/useSession';
import { useLiveOffers } from '@/hooks/useCatalogOffers';
import { BILLING_OFFERS, coreOffers, lessonsOfferPath, themedBundles, type BillingOffer } from '@/lib/billing/catalog';

const COMPARE_ROWS: Array<{ label: string; plans: string[] }> = [
  { label: 'Journal, practice, and check-ins', plans: ['included', 'module-sleep', 'module-life-transitions', 'program'] },
  { label: 'Starting Out', plans: ['included', 'module-sleep', 'module-life-transitions', 'program'] },
  { label: 'QHRT Foundation module', plans: ['included', 'module-sleep', 'module-life-transitions', 'program'] },
  { label: 'Badges and certificates for finished modules', plans: ['included', 'module-sleep', 'module-life-transitions', 'program'] },
  { label: 'Sleep module', plans: ['module-sleep', 'program'] },
  { label: 'Life Transitions module', plans: ['module-life-transitions', 'program'] },
  { label: 'Guided QHRT Reflection', plans: ['module-sleep', 'module-life-transitions', 'program'] },
  { label: 'Body Composition module', plans: ['program'] },
  { label: 'Modules added later', plans: ['program'] },
  { label: 'One payment, no subscription', plans: ['module-sleep', 'module-life-transitions', 'program'] },
];

const PRICING_FAQ = [
  {
    id: 'subscription',
    question: 'Is this a subscription?',
    answer: 'No. Sleep, Life Transitions, and Everything are each a single payment. Nothing renews.',
  },
  {
    id: 'free',
    question: 'What can I use without paying?',
    answer:
      'Foundation stays open with any account. That includes Starting Out, the QHRT Foundation module, your journal, practice, and check-ins.',
  },
  {
    id: 'everything',
    question: 'What does Everything include?',
    answer:
      'Sleep, Life Transitions, every other module on QHRT, and modules added after you pay. You do not pay again when new ones arrive.',
  },
  {
    id: 'bundles',
    question: 'What is a bundle?',
    answer:
      'Two modules grouped around something you are going through, such as heartbreak or sleep problems, for one payment. Everything still opens every module.',
  },
  {
    id: 'later',
    question: 'Can I start with one module and add more later?',
    answer: 'Yes. Add Sleep or Life Transitions on its own, and open another module or Everything whenever you like.',
  },
  {
    id: 'pay',
    question: 'How do I pay?',
    answer: 'By card, through a secure checkout. Your card details go to the payment provider, not to QHRT.',
  },
  {
    id: 'therapy',
    question: 'Is a paid module therapy or medical care?',
    answer:
      'No. Every QHRT module is coaching and education only. If you have a health concern, talk to a professional licensed in your state.',
  },
];

function PlanColumn({
  offer,
  signedIn,
  onChoose,
}: {
  offer: BillingOffer;
  signedIn: boolean;
  onChoose: () => void;
}) {
  const featured = offer.featured === true;
  const included = offer.kind === 'included';

  return (
    <OfferPlanCard
      offer={offer}
      action={
        included && signedIn ? (
          <Button size="sm" variant="tertiary" className="w-full" isDisabled>
            Current plan
          </Button>
        ) : (
          <Button size="sm" variant={featured ? 'primary' : 'outline'} className="w-full" onPress={onChoose}>
            {included ? 'Get started' : featured ? 'Get Everything' : `Add ${offer.title}`}
          </Button>
        )
      }
    />
  );
}

function BundleCard({ offer, onChoose }: { offer: BillingOffer; onChoose: () => void }) {
  return (
    <OfferBundleCard
      offer={offer}
      action={
        <Button size="sm" variant="outline" className="w-full" onPress={onChoose}>
          {`Get ${offer.title}`}
        </Button>
      }
    />
  );
}

function CompareTable({ offers: CORE_OFFERS }: { offers: BillingOffer[] }) {
  return (
    <div className="w-full max-w-full overflow-x-auto">
      <div
        className="grid min-w-[44rem] items-center gap-x-4"
        style={{ gridTemplateColumns: `minmax(14rem,1.6fr) repeat(${CORE_OFFERS.length}, minmax(0,1fr))` }}
        role="table"
        aria-label="Compare plans"
      >
        <div role="row" className="contents">
          <span role="columnheader">
            <span className="sr-only">Feature</span>
          </span>
          {CORE_OFFERS.map((offer) => (
            <Typography key={offer.key} role="columnheader" type="body-sm" weight="medium" className="py-3 text-center">
              {offer.title}
            </Typography>
          ))}
        </div>
        {COMPARE_ROWS.map((row, index) => (
          <Fragment key={row.label}>
            <div role="row" className="contents">
              <Typography
                role="rowheader"
                type="body-sm"
                className={`rounded-l-lg py-3 pl-4 ${index % 2 === 0 ? 'bg-default/25' : ''}`}
              >
                {row.label}
              </Typography>
              {CORE_OFFERS.map((offer, column) => {
                const has = row.plans.includes(offer.key);
                return (
                  <span
                    key={offer.key}
                    role="cell"
                    className={`-ml-4 flex h-full items-center justify-center py-3 pl-4 ${
                      index % 2 === 0 ? 'bg-default/25' : ''
                    } ${column === CORE_OFFERS.length - 1 ? 'rounded-r-lg' : ''}`}
                  >
                    {has ? (
                      <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2} aria-label="Included" />
                    ) : (
                      <span className="text-muted" aria-label="Not included">
                        –
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  );
}

export default function PricingPlans({
  layout = 'page',
  onLeave,
}: {
  layout?: 'page' | 'modal';
  onLeave?: () => void;
}) {
  const router = useRouter();
  const { session } = useSession();
  const signedIn = Boolean(session);
  const [guestOffer, setGuestOffer] = useState<BillingOffer | null>(null);
  const offers = useLiveOffers(BILLING_OFFERS);
  const CORE_OFFERS = coreOffers(offers);
  const BUNDLES = themedBundles(offers);

  const choose = (offer: BillingOffer) => {
    if (!signedIn) {
      if (offer.kind === 'included') router.push('/signup');
      else setGuestOffer(offer);
      return;
    }
    router.push(lessonsOfferPath(offer.key));
  };

  return (
    <div className={layout === 'modal' ? 'flex min-w-0 flex-col gap-12' : 'flex min-w-0 flex-col gap-16 pb-16'}>
      <div className="flex flex-col gap-8">
        <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 2xl:grid-cols-4">
          {CORE_OFFERS.map((offer) => (
            <PlanColumn key={offer.key} offer={offer} signedIn={signedIn} onChoose={() => choose(offer)} />
          ))}
        </div>
        {layout === 'modal' ? (
          <div className="mx-auto flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <Link
              href="/pricing#compare"
              onClick={() => onLeave?.()}
              className="flex w-fit items-center gap-1 text-sm text-muted transition-colors hover:text-foreground"
            >
              Compare all features
              <HugeiconsIcon icon={ArrowDown01Icon} size={14} strokeWidth={1.75} />
            </Link>
            <Link
              href="/pricing#bundles"
              onClick={() => onLeave?.()}
              className="text-sm text-muted transition-colors hover:text-foreground"
            >
              Bundles
            </Link>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => document.getElementById('compare')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            className="mx-auto flex w-fit items-center gap-1 text-sm text-muted transition-colors hover:text-foreground"
          >
            Compare all features
            <HugeiconsIcon icon={ArrowDown01Icon} size={14} strokeWidth={1.75} />
          </button>
        )}
      </div>

      {layout === 'page' && BUNDLES.length > 0 ? (
        <section id="bundles" className="flex scroll-mt-[calc(var(--app-navbar-height)+1.5rem)] flex-col gap-6">
          <div className="flex max-w-xl flex-col gap-2">
            <Typography type="h3" weight="normal" className="tracking-tight">
              Bundles
            </Typography>
            <Typography type="body" color="muted">
              Modules grouped around what you are going through. One payment for the set.
            </Typography>
          </div>
          <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 2xl:grid-cols-3">
            {BUNDLES.map((offer) => (
              <BundleCard key={offer.key} offer={offer} onChoose={() => choose(offer)} />
            ))}
          </div>
        </section>
      ) : null}

      {layout === 'page' ? (
      <>
      <section id="compare" className="flex min-w-0 scroll-mt-[calc(var(--app-navbar-height)+1.5rem)] flex-col gap-6">
        <Typography type="h3" weight="normal" className="tracking-tight">
          Compare plans
        </Typography>
        <CompareTable offers={CORE_OFFERS} />
      </section>

      <section className="flex flex-col gap-4">
        <Typography type="h3" weight="normal" className="tracking-tight">
          FAQs
        </Typography>
        <Accordion>
          {PRICING_FAQ.map((item) => (
            <Accordion.Item key={item.id} id={item.id}>
              <Accordion.Heading>
                <Accordion.Trigger className="px-0 py-5 font-normal tracking-tight hover:bg-transparent data-[hovered=true]:bg-transparent">
                  <Typography type="body" className="font-normal tracking-tight">
                    {item.question}
                  </Typography>
                  <Accordion.Indicator />
                </Accordion.Trigger>
              </Accordion.Heading>
              <Accordion.Panel>
                <Accordion.Body className="max-w-xl px-0 pb-5">
                  <Typography type="body-sm" color="muted">
                    {item.answer}
                  </Typography>
                </Accordion.Body>
              </Accordion.Panel>
            </Accordion.Item>
          ))}
        </Accordion>
        <Typography type="body-sm" color="muted" className="pt-4">
          Still have questions? Visit the{' '}
          <Link href="/faq" className="underline underline-offset-4 hover:text-foreground">
            FAQ
          </Link>{' '}
          or{' '}
          <Link href="/contact" className="underline underline-offset-4 hover:text-foreground">
            contact us
          </Link>
          .
        </Typography>
      </section>
      </>
      ) : null}

      <OfferModal offer={guestOffer} mode="guest" onClose={() => setGuestOffer(null)} />
    </div>
  );
}
