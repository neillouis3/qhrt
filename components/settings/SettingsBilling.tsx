'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Switch, Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowRight01Icon,
  CheckmarkCircle02Icon,
  Download01Icon,
  GiftIcon,
  Invoice01Icon,
  LockIcon,
  PackageIcon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import { usePricingModal } from '@/components/billing/PricingModal';
import type { AccessData } from '@/components/user/ProfileAccess';
import { BadgeMedallion } from '@/components/user/AchievementBadge';
import { clearSessionCache, useSession } from '@/hooks/useSession';
import { packagesPath } from '@/lib/billing/catalog';
import { emailPrefsFromUser } from '@/lib/userSettings';
import { useLocale } from '@/context/LocaleContext';

type BillingView = 'overview' | 'packages' | 'history';

function formatCents(cents: number) {
  return (cents / 100).toLocaleString(undefined, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  });
}

function formatDate(value: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function packageLength(
  start: string | null,
  end: string | null,
  t: (key: string, params?: Record<string, string | number>) => string
) {
  if (!end) return t('settings.billing.lifetime');
  const from = start ? Date.parse(start) : NaN;
  const to = Date.parse(end);
  if (Number.isNaN(from) || Number.isNaN(to) || to <= from)
    return t('settings.billing.notRecorded');
  const days = Math.round((to - from) / 86_400_000);
  return days === 1
    ? t('settings.billing.durationDay')
    : t('settings.billing.durationDays', { count: days });
}

function parseView(value: string | null): BillingView {
  if (value === 'packages') return 'packages';
  if (value === 'history' || value === 'payment') return 'history';
  return 'overview';
}

function statusLabel(
  status: AccessData['invoices'][number]['status'] | undefined,
  t: (key: string) => string
) {
  if (status === 'paid') return t('settings.billing.statusPaid');
  if (status === 'granted') return t('settings.billing.statusGranted');
  if (status === 'expired') return t('settings.billing.statusExpired');
  return t('settings.billing.statusOpen');
}

function StatusMark({
  status,
  label,
}: {
  status: AccessData['invoices'][number]['status'] | undefined;
  label: string;
}) {
  const icon = status === 'paid' ? Tick02Icon : status === 'granted' ? GiftIcon : Invoice01Icon;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-muted">
      <HugeiconsIcon icon={icon} size={16} strokeWidth={1.5} />
      {label}
    </span>
  );
}

function SectionHead({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-3">
      <Typography type="h5">{title}</Typography>
      {action}
    </div>
  );
}

function TextLink({
  href,
  onClick,
  children,
  compact,
}: {
  href?: string;
  onClick?: () => void;
  children: ReactNode;
  compact?: boolean;
}) {
  const className = `${compact ? 'text-xs' : 'text-sm'} text-brand hover:opacity-80`;
  if (href) {
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={className}>
      {children}
    </button>
  );
}

function BillingRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-10">
      <div className="min-w-0 flex-1">
        <Typography type="body-sm" className="font-medium">
          {label}
        </Typography>
        {description ? (
          <Typography type="body-sm" color="muted" className="mt-0.5">
            {description}
          </Typography>
        ) : null}
      </div>
      {children ? <div className="shrink-0 sm:flex sm:w-56 sm:justify-end">{children}</div> : null}
    </div>
  );
}

function PackageRow({
  title,
  detail,
  price,
  granted,
}: {
  title: string;
  detail: string;
  price: string;
  granted?: boolean;
}) {
  return (
    <div className="flex items-start gap-4 py-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
        <HugeiconsIcon icon={granted ? GiftIcon : PackageIcon} size={18} strokeWidth={1.5} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <Typography type="body-sm">{title}</Typography>
          <Typography type="body-sm" color="muted" className="shrink-0 tabular-nums">
            {price}
          </Typography>
        </div>
        <Typography type="body-xs" color="muted">
          {detail}
        </Typography>
      </div>
    </div>
  );
}

function ModuleAccessRow({
  module,
  t,
}: {
  module: AccessData['modules'][number];
  t: (key: string, params?: Record<string, string | number>) => string;
}) {
  const locked = module.status === 'locked';
  const percent =
    module.lessonsTotal > 0 ? Math.round((module.lessonsDone / module.lessonsTotal) * 100) : 0;
  const href = locked ? packagesPath(module.slug) : `/modules/${module.slug}`;
  const action = locked
    ? t('settings.billing.unlock')
    : module.completedAt
      ? t('settings.billing.review')
      : module.lessonsDone > 0
        ? t('settings.billing.continue')
        : t('settings.billing.start');
  const subtitle = locked
    ? t('settings.billing.lockedHint')
    : module.status === 'included'
      ? t('settings.billing.includedHint')
      : module.via
        ? t('settings.billing.via', { name: module.via })
        : t('settings.billing.statusOpen');

  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-default/40"
    >
      <BadgeMedallion
        title={module.title}
        badge={module.badge}
        className="size-11"
        iconSize={18}
        muted={locked}
      />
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
            {t('settings.billing.completedOn', { date: formatDate(module.completedAt) })}
          </span>
        ) : (
          <span className="flex items-center gap-3">
            <span className="h-1 flex-1 overflow-hidden rounded-full bg-background">
              <span
                className="block h-full rounded-full bg-brand"
                style={{ width: `${percent}%` }}
              />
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

export default function SettingsBilling() {
  const { t } = useLocale();
  const searchParams = useSearchParams();
  const view = parseView(searchParams.get('view'));
  const openPricing = usePricingModal();
  const [access, setAccess] = useState<AccessData | null>(null);
  const [error, setError] = useState('');
  const { session, invalidate } = useSession();
  const [receiptsOverride, setReceiptsOverride] = useState<boolean | null>(null);
  const [savingReceipts, setSavingReceipts] = useState(false);
  const [receiptError, setReceiptError] = useState('');
  const emailReceipts =
    receiptsOverride ?? (session?.user ? emailPrefsFromUser(session.user).receipts : true);

  const saveReceipts = async (next: boolean) => {
    setReceiptsOverride(next);
    setSavingReceipts(true);
    setReceiptError('');
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emailReceipts: next }),
      });
      if (!res.ok) throw new Error();
      clearSessionCache();
      invalidate();
    } catch {
      setReceiptsOverride(!next);
      setReceiptError(t('settings.billing.receiptsError'));
    } finally {
      setSavingReceipts(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch('/api/user/profile', { cache: 'no-store' });
          const json = (await res.json().catch(() => ({}))) as {
            access?: AccessData;
            error?: string;
          };
          if (!res.ok) throw new Error(json.error ?? 'Could not load access.');
          setAccess(
            json.access ?? { offers: [], modules: [], purchases: [], invoices: [], spentCents: 0 }
          );
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Could not load access.');
        }
      })();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const openModules = access?.modules.filter((module) => module.status !== 'locked') ?? [];
  const lockedModules = access?.modules.filter((module) => module.status === 'locked') ?? [];
  const chaptersDone = openModules.reduce((sum, module) => sum + module.lessonsDone, 0);
  const chaptersTotal = openModules.reduce((sum, module) => sum + module.lessonsTotal, 0);
  const spent = access?.spentCents ?? 0;
  const title = t(`settings.billing.view.${view}`);

  const compareLink = (
    <TextLink onClick={() => openPricing?.()}>{t('settings.billing.compare')}</TextLink>
  );

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1 pb-2">
        <Typography type="h3" weight="normal">
          {title}
        </Typography>
        <Typography type="body-sm" color="muted">
          {t(`settings.billing.subtitle.${view}`)}
        </Typography>
      </header>

      {error ? (
        <Typography type="body-sm" className="text-danger">
          {error}
        </Typography>
      ) : null}

      {view === 'overview' ? (
        <div className="flex flex-col gap-8">
          <div className="grid grid-cols-1 gap-6 rounded-xl bg-default/30 p-5 sm:grid-cols-3 sm:gap-8">
            <div className="flex flex-col gap-1.5">
              <Typography type="body-xs" color="muted">
                {t('settings.billing.spent')}
              </Typography>
              <p className="text-2xl tabular-nums tracking-tight">
                {access ? formatCents(spent) : t('settings.billing.loadingValue')}
              </p>
              <Typography type="body-xs" color="muted">
                {t('settings.billing.spentHint')}
              </Typography>
            </div>
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-3">
                <Typography type="body-xs" color="muted">
                  {t('settings.billing.openModules')}
                </Typography>
                <TextLink href="/lessons" compact>
                  {t('settings.billing.modulesLink')}
                </TextLink>
              </div>
              <p className="text-2xl tabular-nums tracking-tight">
                {access
                  ? `${openModules.length} / ${access.modules.length}`
                  : t('settings.billing.loadingValue')}
              </p>
              <Typography type="body-xs" color="muted">
                {chaptersTotal > 0
                  ? t('settings.billing.chaptersHint', { done: chaptersDone, total: chaptersTotal })
                  : t('settings.billing.openHint')}
              </Typography>
            </div>
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-3">
                <Typography type="body-xs" color="muted">
                  {t('settings.billing.nextPayment')}
                </Typography>
                <TextLink href="/settings?tab=billing&view=history" compact>
                  {t('settings.billing.view.history')}
                </TextLink>
              </div>
              <p className="text-2xl tracking-tight">{t('settings.billing.none')}</p>
            </div>
          </div>

          <section>
            <SectionHead title={t('settings.billing.paymentSection')} />
            <BillingRow
              label={t('settings.billing.method')}
              description={t('settings.billing.methodHint')}
            />
            <BillingRow
              label={t('settings.billing.invoices')}
              description={t('settings.billing.invoicesHint')}
            >
              <Link
                href="/settings?tab=billing&view=history"
                className="inline-flex h-8 items-center rounded-full border border-default px-3 text-sm hover:bg-default/40"
              >
                {t('settings.billing.viewInvoices')}
              </Link>
            </BillingRow>
            <BillingRow
              label={t('settings.billing.receipts')}
              description={receiptError || t('settings.billing.receiptsHint')}
            >
              <Switch
                aria-label={t('settings.billing.receipts')}
                isSelected={emailReceipts}
                isDisabled={!session?.user || savingReceipts}
                onChange={(next) => void saveReceipts(next)}
              >
                <Switch.Content>
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                </Switch.Content>
              </Switch>
            </BillingRow>
          </section>
        </div>
      ) : null}

      {view === 'packages' ? (
        <div className="flex flex-col gap-8">
          <section>
            <SectionHead title={t('settings.billing.onAccount')} action={compareLink} />
            <div className="flex flex-col rounded-xl bg-default/30 px-5">
              <PackageRow
                title={t('settings.billing.foundation')}
                detail={t('settings.billing.foundationHint')}
                price={t('settings.billing.included')}
              />
              {(access?.offers ?? []).map((offer) => {
                const granted = offer.source === 'grant' || offer.source === 'demo';
                return (
                  <PackageRow
                    key={offer.key}
                    title={offer.title}
                    detail={offer.summary}
                    price={granted ? t('settings.billing.included') : offer.price}
                    granted={granted}
                  />
                );
              })}
            </div>
          </section>

          <section>
            <SectionHead
              title={t('settings.billing.available')}
              action={<TextLink href="/packages">{t('settings.billing.browse')}</TextLink>}
            />
            {lockedModules.length === 0 ? (
              <div className="rounded-xl bg-default/30 px-5 py-4">
                <Typography type="body-sm" color="muted">
                  {t('settings.billing.allOpen')}
                </Typography>
              </div>
            ) : (
              <div className="rounded-xl bg-default/30 p-3 sm:p-4">
                <div className="grid gap-1 md:grid-cols-2 md:gap-x-6">
                  {lockedModules.map((module) => (
                    <ModuleAccessRow key={module.slug} module={module} t={t} />
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      ) : null}

      {view === 'history' ? (
        <div className="flex flex-col gap-10">
          <section>
            <SectionHead title={t('settings.billing.modulesTable')} />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[44rem] text-left text-sm">
                <thead>
                  <tr className="text-muted">
                    <th className="py-3 pr-6 font-normal">{t('settings.billing.colModule')}</th>
                    <th className="py-3 pr-6 font-normal">{t('settings.billing.colDate')}</th>
                    <th className="py-3 pr-6 font-normal">{t('settings.billing.colPackage')}</th>
                    <th className="py-3 pr-6 font-normal">{t('settings.billing.colExpires')}</th>
                    <th className="py-3 font-normal">{t('settings.billing.colDone')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(access?.purchases ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-3 text-muted">
                        {t('settings.billing.noPurchases')}
                      </td>
                    </tr>
                  ) : (
                    (access?.purchases ?? []).map((purchase) => (
                      <tr key={purchase.key}>
                        <td className="py-3 pr-6">{purchase.module}</td>
                        <td className="py-3 pr-6 text-muted tabular-nums">
                          {formatDate(purchase.purchasedAt) || t('settings.billing.notRecorded')}
                        </td>
                        <td className="py-3 pr-6">
                          <span className="block tabular-nums">
                            {packageLength(purchase.purchasedAt, purchase.expiresAt, t)}
                          </span>
                          <span className="block text-xs text-muted">{purchase.packageTitle}</span>
                        </td>
                        <td className="py-3 pr-6 text-muted tabular-nums">
                          {purchase.expiresAt
                            ? formatDate(purchase.expiresAt)
                            : t('settings.billing.neverExpires')}
                        </td>
                        <td className="py-3 tabular-nums">
                          {purchase.completedAt ? (
                            <span className="inline-flex items-center gap-1.5">
                              <HugeiconsIcon
                                icon={Tick02Icon}
                                size={14}
                                strokeWidth={2}
                                className="text-brand"
                              />
                              {formatDate(purchase.completedAt)}
                            </span>
                          ) : (
                            <span className="text-muted">{t('settings.billing.inProgress')}</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <SectionHead title={t('settings.billing.paymentsTable')} />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] text-left text-sm">
                <thead>
                  <tr className="text-muted">
                    <th className="py-3 pr-6 font-normal">{t('settings.billing.colPackage')}</th>
                    <th className="py-3 pr-6 font-normal">
                      {t('settings.billing.colInvoiceDate')}
                    </th>
                    <th className="py-3 pr-6 font-normal">{t('settings.billing.colAmount')}</th>
                    <th className="py-3 pr-6 font-normal">{t('settings.billing.colStatus')}</th>
                    <th className="py-3 font-normal">
                      <span className="sr-only">{t('settings.billing.colReceipt')}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {(access?.invoices ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-3 text-muted">
                        {t('settings.billing.noPurchases')}
                      </td>
                    </tr>
                  ) : (
                    (access?.invoices ?? []).map((invoice) => (
                      <tr key={invoice.key}>
                        <td className="py-3 pr-6">
                          <span className="block">{invoice.title}</span>
                          <span className="block text-xs text-muted">
                            {invoice.kind === 'bundle'
                              ? t('settings.billing.kindBundle')
                              : t('settings.billing.kindPackage')}
                          </span>
                        </td>
                        <td className="py-3 pr-6 text-muted tabular-nums">
                          {formatDate(invoice.invoiceDate) || t('settings.billing.notRecorded')}
                        </td>
                        <td className="py-3 pr-6 tabular-nums">
                          {formatCents(invoice.amountCents)}
                        </td>
                        <td className="py-3 pr-6">
                          <StatusMark
                            status={invoice.status}
                            label={statusLabel(invoice.status, t)}
                          />
                        </td>
                        <td className="py-3 text-right">
                          <a
                            href={`/api/user/receipts/${encodeURIComponent(invoice.key)}`}
                            download
                            className="inline-flex items-center gap-1.5 text-sm text-brand hover:opacity-80"
                          >
                            <HugeiconsIcon icon={Download01Icon} size={16} strokeWidth={1.5} />
                            {t('settings.billing.downloadPdf')}
                          </a>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
