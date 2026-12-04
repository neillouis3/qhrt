export type OfferKind = 'included' | 'module' | 'bundle';
export type BillingInterval = null | 'month' | 'year';

export type BillingOffer = {
  key: string;
  kind: OfferKind;
  title: string;
  summary: string;
  details: string[];
  priceCents: number;
  currency: 'usd';
  interval: BillingInterval;
  /** Module slugs this offer unlocks. `['*']` is the full program. */
  unlocks: string[];
  featured?: boolean;
  badge?: string;
};

export const INCLUDED_MODULE_SLUGS = ['qhrt-foundation'] as const;

export const PROGRAM_OFFER_KEY = 'program';

export const BILLING_OFFERS: BillingOffer[] = [
  {
    key: 'included',
    kind: 'included',
    title: 'Foundation',
    summary: 'Starting Out and the QHRT Foundation lesson stay open with your account.',
    details: [
      'Journal, practice, and check-ins',
      'Starting Out',
      'QHRT Foundation lesson',
      'Open with your account',
    ],
    priceCents: 0,
    currency: 'usd',
    interval: null,
    unlocks: [...INCLUDED_MODULE_SLUGS],
  },
  {
    key: 'module-sleep',
    kind: 'module',
    title: 'Sleep',
    summary: 'Introduction, check-in, and a guided reflection.',
    details: [
      'Opens the Sleep lesson',
      'Introduction and check-in',
      'Guided reflection',
      'One payment',
    ],
    priceCents: 3900,
    currency: 'usd',
    interval: null,
    unlocks: ['sleep'],
  },
  {
    key: 'module-life-transitions',
    kind: 'module',
    title: 'Life Transitions',
    summary: 'Support for change, in the same form as Sleep.',
    details: [
      'Opens the Life Transitions lesson',
      'Introduction and check-in',
      'Guided reflection',
      'One payment',
    ],
    priceCents: 3900,
    currency: 'usd',
    interval: null,
    unlocks: ['life-transitions'],
  },
  {
    key: 'bundle-heartbreak',
    kind: 'bundle',
    title: 'Heartbreak',
    summary: 'For a breakup, a loss, or an ending, and the restless nights that come with it.',
    details: ['Life Transitions module', 'Sleep module', 'Two guided reflections', 'One payment'],
    priceCents: 5900,
    currency: 'usd',
    interval: null,
    unlocks: ['life-transitions', 'sleep'],
  },
  {
    key: 'bundle-sleep-problems',
    kind: 'bundle',
    title: 'Sleep Problems',
    summary: 'For nights that run late and days that feel heavy in the body.',
    details: ['Sleep module', 'Body Composition module', 'Sleep reflection', 'One payment'],
    priceCents: 5900,
    currency: 'usd',
    interval: null,
    unlocks: ['sleep', 'body-composition'],
  },
  {
    key: 'bundle-fresh-start',
    kind: 'bundle',
    title: 'Fresh Start',
    summary: 'For a move, a new role, or a new chapter, and how you feel in your body through it.',
    details: ['Life Transitions module', 'Body Composition module', 'Life Transitions reflection', 'One payment'],
    priceCents: 5900,
    currency: 'usd',
    interval: null,
    unlocks: ['life-transitions', 'body-composition'],
  },
  {
    key: PROGRAM_OFFER_KEY,
    kind: 'bundle',
    title: 'Everything',
    summary: 'Sleep, Life Transitions, and lessons added later. One payment.',
    details: [
      'Everything in Sleep',
      'Everything in Life Transitions',
      'Lessons added later',
      'One payment',
    ],
    priceCents: 8900,
    currency: 'usd',
    interval: null,
    unlocks: ['*'],
    featured: true,
  },
];

export const PACKAGES_HEADING = 'Access';

export const PACKAGES_INTRO =
  'Start with Foundation. Add a lesson, or open all of them.';

export function getOffer(key: string): BillingOffer | undefined {
  return BILLING_OFFERS.find((offer) => offer.key === key);
}

/** A bundle that opens a set of modules, not the full program. */
export function isThemedBundle(offer: BillingOffer): boolean {
  return offer.kind === 'bundle' && !offer.unlocks.includes('*');
}

/** Foundation, single modules, and Everything. */
export function coreOffers(offers: BillingOffer[] = BILLING_OFFERS): BillingOffer[] {
  return offers.filter((offer) => !isThemedBundle(offer));
}

export function themedBundles(offers: BillingOffer[] = BILLING_OFFERS): BillingOffer[] {
  return offers.filter(isThemedBundle);
}

/** Savings against buying each module on its own. Null when a module has no single price. */
export function bundleSavingsCents(offer: BillingOffer): number | null {
  if (!isThemedBundle(offer)) return null;
  let total = 0;
  for (const slug of offer.unlocks) {
    const single = BILLING_OFFERS.find((item) => item.kind === 'module' && item.unlocks.includes(slug));
    if (!single) return null;
    total += single.priceCents;
  }
  const savings = total - offer.priceCents;
  return savings > 0 ? savings : null;
}

export function purchasableOffers(): BillingOffer[] {
  return BILLING_OFFERS.filter((offer) => offer.kind !== 'included');
}

export function formatOfferPrice(offer: BillingOffer): string {
  if (offer.priceCents <= 0) return 'Included';
  const amount = (offer.priceCents / 100).toLocaleString('en-US', {
    style: 'currency',
    currency: offer.currency.toUpperCase(),
    maximumFractionDigits: 0,
  });
  if (offer.interval === 'month') return `${amount} / month`;
  if (offer.interval === 'year') return `${amount} / year`;
  return amount;
}

export function offerUnlocksModule(offer: BillingOffer, moduleSlug: string): boolean {
  if (offer.unlocks.includes('*')) return true;
  return offer.unlocks.includes(moduleSlug);
}

export function offersForModule(moduleSlug: string): BillingOffer[] {
  if ((INCLUDED_MODULE_SLUGS as readonly string[]).includes(moduleSlug)) {
    return BILLING_OFFERS.filter((offer) => offer.key === 'included');
  }
  return purchasableOffers().filter((offer) => offerUnlocksModule(offer, moduleSlug));
}

export function moduleAccessFromKeys(
  moduleSlug: string,
  entitledKeys: Iterable<string>
): 'open' | 'locked' {
  if ((INCLUDED_MODULE_SLUGS as readonly string[]).includes(moduleSlug)) return 'open';
  const keys = new Set(entitledKeys);
  if (keys.has(PROGRAM_OFFER_KEY)) return 'open';
  for (const offer of BILLING_OFFERS) {
    if (!keys.has(offer.key)) continue;
    if (offerUnlocksModule(offer, moduleSlug)) return 'open';
  }
  return 'locked';
}

export function offerKeyForModule(moduleSlug: string): string {
  const direct = `module-${moduleSlug}`;
  if (getOffer(direct)) return direct;
  return PROGRAM_OFFER_KEY;
}

export function lessonsOfferPath(offerKey: string): string {
  return `/lessons?offer=${encodeURIComponent(offerKey)}`;
}

export function packagesPath(moduleSlug?: string | null): string {
  if (!moduleSlug) return '/packages';
  return `/packages?module=${encodeURIComponent(moduleSlug)}`;
}

export function publicOfferView(offer: BillingOffer) {
  return {
    key: offer.key,
    kind: offer.kind,
    title: offer.title,
    summary: offer.summary,
    details: offer.details,
    price: formatOfferPrice(offer),
    priceCents: offer.priceCents,
    interval: offer.interval,
    unlocks: offer.unlocks,
    featured: offer.featured === true,
    badge: offer.badge ?? null,
  };
}

export type PublicOffer = ReturnType<typeof publicOfferView>;

export function offerFromPublic(row: PublicOffer): BillingOffer {
  return {
    key: row.key,
    kind: row.kind,
    title: row.title,
    summary: row.summary,
    details: row.details,
    priceCents: row.priceCents,
    currency: 'usd',
    interval: row.interval,
    unlocks: row.unlocks,
    featured: row.featured,
    badge: row.badge ?? undefined,
  };
}

/** Swaps in admin-set price and copy for any offer the live catalog has. */
export function withLiveOffers(offers: BillingOffer[], live: PublicOffer[] | null): BillingOffer[] {
  if (!live) return offers;
  const byKey = new Map(live.map((row) => [row.key, row]));
  return offers.flatMap((offer) => {
    const row = byKey.get(offer.key);
    return row ? [offerFromPublic(row)] : [];
  });
}
