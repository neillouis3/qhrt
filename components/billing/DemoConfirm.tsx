'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button, Typography } from '@heroui/react';
import AppCard from '@/components/ui/AppCard';
import UserPageShell, { PageHeader } from '@/components/layout/UserPageShell';
import { useLiveOffer } from '@/hooks/useCatalogOffers';
import { getOffer, formatOfferPrice, packagesPath } from '@/lib/billing/catalog';

export default function DemoConfirm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const offerKey = searchParams.get('offer') ?? '';
  const moduleSlug = searchParams.get('module');
  const promoCode = searchParams.get('promo');
  const offer = useLiveOffer(getOffer(offerKey));
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [quote, setQuote] = useState<{ price: string; listPrice: string; label: string } | null>(null);

  useEffect(() => {
    if (!promoCode || !offerKey) return;
    const controller = new AbortController();
    void fetch(`/api/billing/promo?code=${encodeURIComponent(promoCode)}&offer=${encodeURIComponent(offerKey)}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.ok && typeof data.price === 'string') setQuote(data);
        else if (typeof data.error === 'string') setError(data.error);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [promoCode, offerKey]);

  const confirm = async () => {
    if (!offer) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/billing/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ offerKey: offer.key, moduleSlug, ...(promoCode ? { promoCode } : {}) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || typeof data.next !== 'string') {
        throw new Error(typeof data.error === 'string' ? data.error : 'Could not open this lesson.');
      }
      router.replace(data.next);
      router.refresh();
    } catch (err) {
      setLoading(false);
      setError(err instanceof Error ? err.message : 'Could not open this lesson.');
    }
  };

  return (
    <UserPageShell>
      <PageHeader
        title="Demo checkout"
        subtitle="No card is charged. This opens the lesson on this account."
      />
      {offer ? (
        <AppCard className="flex flex-col gap-4 p-5 sm:p-6">
          <div className="flex flex-col gap-1">
            <AppCard.Title className="font-normal tracking-tight">{offer.title}</AppCard.Title>
            {quote ? (
              <Typography type="body">
                {quote.price} <span className="text-muted line-through">{quote.listPrice}</span>{' '}
                <span className="text-sm text-muted">
                  {promoCode} · {quote.label}
                </span>
              </Typography>
            ) : (
              <Typography type="body">{formatOfferPrice(offer)}</Typography>
            )}
          </div>
          <Typography type="body-sm" color="muted">
            {offer.summary}
          </Typography>
          {error ? <p className="text-sm text-danger">{error}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" isPending={loading} isDisabled={loading} onPress={() => void confirm()}>
              Continue
            </Button>
            <Link href={packagesPath(moduleSlug)} className="text-sm text-muted hover:opacity-80">
              Cancel
            </Link>
          </div>
        </AppCard>
      ) : (
        <Typography type="body-sm" color="muted">
          That option is not available.{' '}
          <Link href="/packages" className="text-brand hover:opacity-80">
            Back
          </Link>
        </Typography>
      )}
    </UserPageShell>
  );
}
