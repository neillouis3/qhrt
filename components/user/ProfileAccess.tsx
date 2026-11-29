'use client';

import Link from 'next/link';
import { Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowRight01Icon,
  CheckmarkCircle02Icon,
  GiftIcon,
  LockIcon,
  PackageIcon,
} from '@hugeicons/core-free-icons';
import { usePricingModal } from '@/components/billing/PricingModal';
import { BadgeMedallion } from '@/components/user/AchievementBadge';
import { packagesPath } from '@/lib/billing/catalog';
import type { ModuleBadge } from '@/lib/moduleBadges';

export type AccessData = {
  offers: Array<{
    key: string;
    title: string;
    summary: string;
    price: string;
    priceCents: number;
    grantedAt: string | null;
    expiresAt: string | null;
    source: string | null;
  }>;
  modules: Array<{
    slug: string;
    title: string;
    badge?: ModuleBadge | null;
    status: 'included' | 'owned' | 'locked';
    via: string | null;
    lessonsDone: number;
    lessonsTotal: number;
    completedAt: string | null;
  }>;
  purchases: Array<{
    key: string;
    module: string;
    purchasedAt: string | null;
    packageTitle: string;
    expiresAt: string | null;
    completedAt: string | null;
  }>;
  spentCents: number;
};

function formatDate(value: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function OfferRow({ offer }: { offer: AccessData['offers'][number] }) {
  const granted = offer.source === 'grant' || offer.source === 'demo';
  const purchased = formatDate(offer.grantedAt);
  const details = [
    granted ? 'Granted to you' : purchased ? `Purchased ${purchased}` : null,
    offer.expiresAt ? `Access until ${formatDate(offer.expiresAt)}` : 'Lifetime access',
  ].filter(Boolean);

  return (
    <div className="flex items-start gap-4 py-3">
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand/10 text-brand">
        <HugeiconsIcon icon={granted ? GiftIcon : PackageIcon} size={20} strokeWidth={1.5} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-4">
          <span className="text-base">{offer.title}</span>
          <span className="shrink-0 text-sm tabular-nums">{granted ? 'Free' : offer.price}</span>
        </div>
        <p className="text-sm text-muted">{offer.summary}</p>
        <p className="text-xs text-muted">{details.join('. ')}</p>
      </div>
    </div>
  );
}

function ModuleRow({ module }: { module: AccessData['modules'][number] }) {
  const locked = module.status === 'locked';
  const percent = module.lessonsTotal > 0 ? Math.round((module.lessonsDone / module.lessonsTotal) * 100) : 0;
  const subtitle = locked
    ? 'Not unlocked yet'
    : module.status === 'included'
      ? 'Included with your account'
      : module.via
        ? `Unlocked with ${module.via}`
        : 'Unlocked';
  const action = locked
    ? 'Unlock'
    : module.completedAt
      ? 'Review'
      : module.lessonsDone > 0
        ? 'Continue'
        : 'Start';

  return (
    <Link
      href={locked ? packagesPath(module.slug) : `/modules/${module.slug}`}
      className="group -mx-3 flex items-center gap-4 rounded-2xl px-3 py-3 transition-colors hover:bg-default/30"
    >
      <BadgeMedallion title={module.title} badge={module.badge} className="size-12" iconSize={20} muted={locked} />
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-baseline justify-between gap-3">
          <span className="truncate text-sm">{module.title}</span>
          <span className="flex shrink-0 items-center gap-1 text-xs text-muted transition-colors group-hover:text-foreground">
            {locked ? <HugeiconsIcon icon={LockIcon} size={14} strokeWidth={1.5} /> : null}
            {action}
            <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={1.5} />
          </span>
        </span>
        <span className="text-xs text-muted">{subtitle}</span>
        {locked ? null : module.completedAt ? (
          <span className="flex items-center gap-1 text-xs text-brand">
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} strokeWidth={1.5} />
            Completed {formatDate(module.completedAt)}
          </span>
        ) : (
          <span className="flex items-center gap-3">
            <span className="h-1 flex-1 overflow-hidden rounded-full bg-default/50">
              <span className="block h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
            </span>
            <span className="shrink-0 text-xs text-muted tabular-nums">
              {module.lessonsDone}/{module.lessonsTotal}
            </span>
          </span>
        )}
      </span>
    </Link>
  );
}

export default function ProfileAccess({ access }: { access: AccessData }) {
  const openPricing = usePricingModal();

  return (
    <div className="flex flex-col gap-12">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16">
        <section className="flex flex-col gap-3">
          <Typography type="h5" weight="normal">
            Your packages
          </Typography>
          {access.offers.length > 0 ? (
            access.offers.map((offer) => <OfferRow key={offer.key} offer={offer} />)
          ) : (
            <p className="text-sm text-muted">
              You&apos;re on the free Foundation. Unlock more modules whenever you&apos;re ready.
            </p>
          )}
          <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <button
              type="button"
              onClick={() => openPricing?.()}
              className="inline-flex items-center gap-1 text-brand hover:opacity-70"
            >
              Compare packages
              <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={1.5} />
            </button>
            <Link href="/contact" className="text-muted hover:text-foreground">
              Questions about a charge?
            </Link>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <Typography type="h5" weight="normal">
            Modules
          </Typography>
          <div className="grid gap-x-10 gap-y-1 md:grid-cols-2">
            {access.modules.map((module) => (
              <ModuleRow key={module.slug} module={module} />
            ))}
          </div>
        </section>
      </div>

      <section className="flex flex-col gap-3">
        <Typography type="h5" weight="normal">
          Purchase history
        </Typography>
        <div className="overflow-x-auto rounded-2xl bg-default/25 p-2">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead>
              <tr className="text-muted">
                <th className="px-4 py-3 font-normal">Module purchased</th>
                <th className="px-4 py-3 font-normal">Date purchased</th>
                <th className="px-4 py-3 font-normal">Package purchased</th>
                <th className="px-4 py-3 font-normal">Package expiration date</th>
                <th className="px-4 py-3 font-normal">Module completed</th>
              </tr>
            </thead>
            <tbody>
              {(access.purchases ?? []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-3 text-muted">
                    No purchases yet.
                  </td>
                </tr>
              ) : (
                access.purchases.map((purchase) => (
                  <tr key={purchase.key}>
                    <td className="px-4 py-3">{purchase.module}</td>
                    <td className="px-4 py-3 text-muted tabular-nums">{formatDate(purchase.purchasedAt) || 'Not recorded'}</td>
                    <td className="px-4 py-3 text-muted">{purchase.packageTitle}</td>
                    <td className="px-4 py-3 text-muted tabular-nums">{formatDate(purchase.expiresAt) || 'Never'}</td>
                    <td className="px-4 py-3 text-muted tabular-nums">{formatDate(purchase.completedAt) || 'In progress'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
