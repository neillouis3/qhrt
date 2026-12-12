'use client';

import Link from 'next/link';
import { Typography, buttonVariants } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowRight01Icon,
  CheckmarkCircle02Icon,
  GiftIcon,
  LockIcon,
  PackageIcon,
  SparklesIcon,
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
    invoiceDate: string | null;
    reference: string | null;
    status: 'paid' | 'granted' | 'expired' | 'open';
    packageTitle: string;
    expiresAt: string | null;
    completedAt: string | null;
  }>;
  invoices: Array<{
    key: string;
    title: string;
    kind: 'module' | 'bundle';
    reference: string | null;
    invoiceDate: string | null;
    amountCents: number;
    status: 'paid' | 'granted' | 'expired' | 'open';
  }>;
  spentCents: number;
};

type Offer = AccessData['offers'][number];
type AccessModule = AccessData['modules'][number];

const STATUS_LABEL: Record<AccessData['invoices'][number]['status'], string> = {
  paid: 'Paid',
  granted: 'Granted',
  expired: 'Expired',
  open: 'Pending',
};

function formatDate(value: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatCents(cents: number) {
  return (cents / 100).toLocaleString(undefined, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  });
}

function isGranted(offer: Offer) {
  return offer.source === 'grant' || offer.source === 'demo';
}

function SectionTitle({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <Typography type="h5" weight="normal">
        {title}
      </Typography>
      {detail ? <span className="text-sm text-muted tabular-nums">{detail}</span> : null}
    </div>
  );
}

function PlanCard({
  offers,
  openCount,
  total,
  onCompare,
}: {
  offers: Offer[];
  openCount: number;
  total: number;
  onCompare?: () => void;
}) {
  const everythingOpen = total > 0 && openCount === total;
  return (
    <section className="flex flex-col gap-6 rounded-3xl border border-border p-5 sm:p-6 lg:flex-row lg:items-center lg:gap-10">
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        {offers.length > 0 ? (
          offers.map((offer) => {
            const granted = isGranted(offer);
            const facts = [
              granted ? 'Granted to you' : offer.grantedAt ? `Purchased ${formatDate(offer.grantedAt)}` : null,
              offer.expiresAt ? `Access until ${formatDate(offer.expiresAt)}` : 'Lifetime access',
            ].filter(Boolean);
            return (
              <div key={offer.key} className="flex items-start gap-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand/10 text-brand">
                  <HugeiconsIcon icon={granted ? GiftIcon : PackageIcon} size={22} strokeWidth={1.5} />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="text-base font-medium">{offer.title}</span>
                    <span className="text-sm text-muted tabular-nums">{granted ? 'Free' : offer.price}</span>
                  </div>
                  <p className="text-sm text-muted">{offer.summary}</p>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {facts.map((fact) => (
                      <span key={fact} className="rounded-full bg-default/40 px-2.5 py-0.5 text-xs">
                        {fact}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="flex items-start gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand/10 text-brand">
              <HugeiconsIcon icon={SparklesIcon} size={22} strokeWidth={1.5} />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <span className="text-base font-medium">Foundation</span>
              <p className="text-sm text-muted">
                Free with your account: the Foundation lesson, your journal and every quick practice.
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="flex shrink-0 flex-col gap-3 border-t border-border pt-5 lg:w-64 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10">
        <div className="flex items-baseline gap-1.5">
          <span className="text-2xl tracking-tight tabular-nums">{openCount}</span>
          <span className="text-sm text-muted">of {total} modules open</span>
        </div>
        <div className="flex gap-1" aria-hidden>
          {Array.from({ length: total }, (_, index) => (
            <span
              key={index}
              className={`h-1.5 flex-1 rounded-full ${index < openCount ? 'bg-brand' : 'bg-default/60'}`}
            />
          ))}
        </div>
        {everythingOpen ? (
          <span className="flex items-center gap-1.5 text-xs text-muted">
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} strokeWidth={1.75} className="text-brand" />
            Everything is unlocked
          </span>
        ) : (
          <button
            type="button"
            onClick={onCompare}
            className={`${buttonVariants({ size: 'sm', variant: 'primary' })} w-fit rounded-full`}
          >
            Unlock more modules
          </button>
        )}
      </div>
    </section>
  );
}

function ModuleCard({ module }: { module: AccessModule }) {
  const locked = module.status === 'locked';
  const percent = module.lessonsTotal > 0 ? Math.round((module.lessonsDone / module.lessonsTotal) * 100) : 0;
  const action = locked ? 'Unlock' : module.completedAt ? 'Review' : module.lessonsDone > 0 ? 'Continue' : 'Start';
  const source = locked
    ? 'Not unlocked yet'
    : module.status === 'included'
      ? 'Included free'
      : module.via
        ? `With ${module.via}`
        : 'Unlocked';

  return (
    <Link
      href={locked ? packagesPath(module.slug) : `/modules/${module.slug}`}
      className={`group flex min-w-0 items-center gap-4 overflow-hidden rounded-2xl p-3 transition-colors ${
        locked ? 'hover:bg-default/30' : 'bg-default/20 hover:bg-default/40'
      }`}
    >
      <BadgeMedallion title={module.title} badge={module.badge} className="size-12" iconSize={20} muted={locked} />
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-baseline justify-between gap-3">
          <span className={`truncate text-sm ${locked ? 'text-muted' : 'font-medium'}`}>{module.title}</span>
          <span
            className={`flex shrink-0 items-center gap-1 text-xs transition-colors ${
              action === 'Continue' ? 'text-brand' : 'text-muted group-hover:text-foreground'
            }`}
          >
            {locked ? <HugeiconsIcon icon={LockIcon} size={13} strokeWidth={1.75} /> : null}
            {action}
            <HugeiconsIcon
              icon={ArrowRight01Icon}
              size={14}
              strokeWidth={1.5}
              className="transition-transform group-hover:translate-x-0.5"
            />
          </span>
        </span>
        {locked ? (
          <span className="text-xs text-muted">
            {module.lessonsTotal ? `${module.lessonsTotal} chapters` : source}
          </span>
        ) : module.completedAt ? (
          <span className="flex items-center gap-1 text-xs text-muted">
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={13} strokeWidth={1.75} className="text-brand" />
            Finished {formatDate(module.completedAt)} · {source}
          </span>
        ) : (
          <span className="flex items-center gap-3">
            <span className="h-1 flex-1 overflow-hidden rounded-full bg-default/60">
              <span className="block h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
            </span>
            <span className="shrink-0 text-xs text-muted tabular-nums">
              {module.lessonsDone} of {module.lessonsTotal}
            </span>
          </span>
        )}
      </span>
    </Link>
  );
}

export default function ProfileAccess({ access }: { access: AccessData }) {
  const openPricing = usePricingModal();
  const open = access.modules.filter((module) => module.status !== 'locked');
  const locked = access.modules.filter((module) => module.status === 'locked');
  const invoices = access.invoices ?? [];
  const finished = open.filter((module) => module.completedAt).length;

  return (
    <div className="flex flex-col gap-12">
      <PlanCard
        offers={access.offers}
        openCount={open.length}
        total={access.modules.length}
        onCompare={() => openPricing?.()}
      />

      <section className="flex flex-col gap-4">
        <SectionTitle title="Open to you" detail={open.length ? `${finished} of ${open.length} finished` : undefined} />
        {open.length > 0 ? (
          <div className="grid gap-3 md:grid-cols-2">
            {open.map((module) => (
              <ModuleCard key={module.slug} module={module} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">Your modules will show here once they load.</p>
        )}
      </section>

      {locked.length > 0 ? (
        <section className="flex flex-col gap-4">
          <SectionTitle title="Locked" detail={`${locked.length} ${locked.length === 1 ? 'module' : 'modules'}`} />
          <div className="grid gap-3 md:grid-cols-2">
            {locked.map((module) => (
              <ModuleCard key={module.slug} module={module} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="flex flex-col gap-4">
        <SectionTitle
          title="Payments"
          detail={access.spentCents > 0 ? `${formatCents(access.spentCents)} total` : undefined}
        />
        {invoices.length > 0 ? (
          <ul className="flex flex-col divide-y divide-border rounded-2xl border border-border">
            {invoices.map((invoice) => {
              const meta = [
                invoice.kind === 'bundle' ? 'Package' : 'Module',
                formatDate(invoice.invoiceDate),
              ].filter(Boolean);
              return (
                <li key={invoice.key} className="flex items-center gap-4 px-4 py-3.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-default/40 text-muted">
                    <HugeiconsIcon
                      icon={invoice.status === 'granted' ? GiftIcon : PackageIcon}
                      size={16}
                      strokeWidth={1.5}
                    />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm">{invoice.title}</span>
                    <span className="truncate text-xs text-muted tabular-nums">{meta.join(' · ')}</span>
                  </div>
                  <span
                    className={`hidden rounded-full px-2 py-0.5 text-xs leading-4 sm:inline ${
                      invoice.status === 'paid' || invoice.status === 'granted'
                        ? 'bg-brand/15 text-brand'
                        : 'bg-default/50 text-muted'
                    }`}
                  >
                    {STATUS_LABEL[invoice.status]}
                  </span>
                  <span className="w-16 shrink-0 text-right text-sm tabular-nums">
                    {invoice.status === 'granted' ? 'Free' : formatCents(invoice.amountCents)}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted">
            {access.offers.some(isGranted)
              ? 'No payments. Your access was granted by the team.'
              : 'No payments yet. Purchases will show here with their date and amount.'}
          </p>
        )}
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <Link href="/settings?tab=billing&view=history" className="text-muted hover:text-foreground">
            Receipts and billing settings
          </Link>
          <Link href="/contact" className="text-muted hover:text-foreground">
            Questions about a charge?
          </Link>
        </div>
      </section>
    </div>
  );
}
