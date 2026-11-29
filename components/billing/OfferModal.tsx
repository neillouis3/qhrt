'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button, Typography, buttonVariants } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';
import Modal from '@/components/ui/Modal';
import { beginPaidCheckout, type CheckoutStart } from '@/components/billing/startCheckout';
import { formatOfferPrice, type BillingOffer } from '@/lib/billing/catalog';

function lessonHref(offer: BillingOffer) {
  const slug = offer.unlocks.find((item) => item !== '*');
  if (slug) return `/modules/${slug}`;
  return '/lessons';
}

const actionButton = `${buttonVariants({ size: 'md', variant: 'primary' })} w-full justify-center bg-background! text-foreground!`;

export function OfferModal({
  offer,
  mode,
  onClose,
}: {
  offer: BillingOffer | null;
  mode: 'guest' | 'member';
  onClose: () => void;
}) {
  const [owned, setOwned] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!offer || mode !== 'member') return;
    const controller = new AbortController();
    setOwned(offer.kind === 'included');
    setError(null);
    void fetch('/api/billing/offers', { signal: controller.signal })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          offers?: { key: string; entitled: boolean }[];
        };
        if (!res.ok) return;
        const row = data.offers?.find((item) => item.key === offer.key);
        if (row?.entitled) setOwned(true);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [offer, mode]);

  const continueCheckout = async () => {
    if (!offer) return;
    setBusy(true);
    setError(null);
    try {
      const moduleSlug = offer.unlocks.find((item) => item !== '*') ?? null;
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ offerKey: offer.key, moduleSlug }),
      });
      const data = (await res.json().catch(() => ({}))) as CheckoutStart;
      if (!res.ok) {
        throw new Error(typeof data.error === 'string' ? data.error : 'Could not continue.');
      }
      await beginPaidCheckout(data);
    } catch (err) {
      setBusy(false);
      setError(err instanceof Error ? err.message : 'Could not continue.');
    }
  };

  const quiet = 'text-[color-mix(in_oklab,var(--brand-foreground)_78%,transparent)]';
  const aside =
    mode === 'guest' ? (
      <>
        <div className="flex flex-col gap-2">
          <Typography type="h4" weight="normal" className="tracking-tight text-[var(--brand-foreground)]">
            Create an account
          </Typography>
          <Typography type="body-sm" className={quiet}>
            Save {offer?.title ?? 'this lesson'} to an account. Foundation, journal, and practice stay open once you
            sign up.
          </Typography>
        </div>
        <div className="mt-auto flex flex-col gap-3 pt-8">
          <Link href="/signup" className={actionButton}>
            Create an account
          </Link>
          <Link href="/login" className={`text-center text-sm ${quiet} underline-offset-4 hover:underline`}>
            Already have an account? Sign in
          </Link>
        </div>
      </>
    ) : owned && offer ? (
      <>
        <div className="flex flex-col gap-2">
          <Typography type="h4" weight="normal" className="tracking-tight text-[var(--brand-foreground)]">
            {offer.title} is open
          </Typography>
          <Typography type="body-sm" className={quiet}>
            It is already on your account.
          </Typography>
        </div>
        <div className="mt-auto pt-8">
          <Link href={lessonHref(offer)} className={actionButton}>
            Open
          </Link>
        </div>
      </>
    ) : (
      <>
        <div className="flex flex-col gap-2">
          <Typography type="h4" weight="normal" className="tracking-tight text-[var(--brand-foreground)]">
            Add {offer?.title ?? 'this lesson'}
          </Typography>
          <Typography type="body-sm" className={quiet}>
            Foundation, journal, and practice stay available.
          </Typography>
        </div>
        {error ? (
          <Typography type="body-sm" className="text-[var(--brand-foreground)]">
            {error}
          </Typography>
        ) : null}
        <div className="mt-auto pt-8">
          <Button
            size="md"
            variant="primary"
            className="w-full bg-background text-foreground"
            isPending={busy}
            isDisabled={busy}
            onPress={() => void continueCheckout()}
          >
            Continue
          </Button>
        </div>
      </>
    );

  return (
    <Modal
      isOpen={Boolean(offer)}
      onClose={onClose}
      title={offer?.title}
      heading={false}
      size="lg"
      className="w-[min(60rem,calc(100vw-2.5rem))]! max-w-none! overflow-hidden"
      bleed
    >
      {offer ? (
        <div className="grid sm:grid-cols-[1.2fr_0.8fr]">
          <div className="flex flex-col gap-6 bg-background px-7 py-7 sm:px-9 sm:py-8">
            <div className="flex flex-col gap-1.5">
              <Typography type="h3" weight="normal" className="tracking-tight">
                {offer.title}
              </Typography>
              <Typography type="h4" weight="normal" className="text-brand">
                {formatOfferPrice(offer)}
              </Typography>
              <Typography type="body-sm" color="muted" className="pt-1">
                {offer.summary}
              </Typography>
            </div>
            <ul className="flex flex-col gap-2.5 border-t border-foreground/10 pt-5">
              {offer.details.map((detail) => (
                <li key={detail} className="flex items-start gap-2.5">
                  <HugeiconsIcon
                    icon={CheckmarkCircle02Icon}
                    size={18}
                    strokeWidth={1.75}
                    className="mt-0.5 shrink-0 text-brand"
                  />
                  <Typography type="body-sm">{detail}</Typography>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col bg-brand px-7 py-7 sm:px-8 sm:py-8 sm:pr-12">{aside}</div>
        </div>
      ) : null}
    </Modal>
  );
}
