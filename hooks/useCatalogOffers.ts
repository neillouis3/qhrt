'use client';

import { useEffect, useMemo, useState } from 'react';
import { withLiveOffers, type BillingOffer, type PublicOffer } from '@/lib/billing/catalog';

let cache: { at: number; offers: PublicOffer[] } | null = null;
let inflight: Promise<PublicOffer[] | null> | null = null;

function loadCatalog(): Promise<PublicOffer[] | null> {
  if (cache && Date.now() - cache.at < 30_000) return Promise.resolve(cache.offers);
  inflight ??= fetch('/api/billing/catalog')
    .then((res) => (res.ok ? res.json() : null))
    .then((data: { offers?: PublicOffer[] } | null) => {
      if (!Array.isArray(data?.offers)) return null;
      cache = { at: Date.now(), offers: data.offers };
      return data.offers;
    })
    .catch(() => null)
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** The on-sale catalog with admin prices, or null until it loads. */
export function useCatalogOffers(): PublicOffer[] | null {
  const [offers, setOffers] = useState<PublicOffer[] | null>(cache?.offers ?? null);
  useEffect(() => {
    let alive = true;
    void loadCatalog().then((next) => {
      if (alive && next) setOffers(next);
    });
    return () => {
      alive = false;
    };
  }, []);
  return offers;
}

/** Static offers with live price and copy; offers taken off sale drop out. */
export function useLiveOffers(offers: BillingOffer[]): BillingOffer[] {
  const live = useCatalogOffers();
  return useMemo(() => withLiveOffers(offers, live), [offers, live]);
}

export function useLiveOffer(offer: BillingOffer | null | undefined): BillingOffer | null {
  const live = useCatalogOffers();
  return useMemo(() => {
    if (!offer) return null;
    const row = live?.find((item) => item.key === offer.key);
    return row ? { ...offer, priceCents: row.priceCents, title: row.title, summary: row.summary, badge: row.badge ?? undefined, featured: row.featured } : offer;
  }, [offer, live]);
}
