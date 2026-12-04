'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button, Chip, Typography } from '@heroui/react';
import { AdminPage } from '@/components/admin/AdminShell';
import { AdminTableSkeleton } from '@/components/admin/AdminLoaders';
import { Toggle } from '@/components/admin/content/shared/Toggle';
import {
  EmptyState,
  Field,
  fieldClass,
  formatAdminDate,
  SchemaMissing,
  sendJson,
} from '@/components/admin/platform/PlatformUi';
import Modal from '@/components/ui/Modal';

type OfferRow = {
  key: string;
  kind: 'included' | 'module' | 'bundle';
  title: string;
  summary: string;
  badge: string;
  featured: boolean;
  active: boolean;
  priceCents: number;
  price: string;
  base: { title: string; summary: string; priceCents: number; price: string; featured: boolean; badge: string };
  overridden: boolean;
  updatedAt: string | null;
};

type PromoRow = {
  code: string;
  description: string;
  percentOff: number | null;
  amountOffCents: number | null;
  offerKeys: string[];
  maxRedemptions: number | null;
  expiresAt: string | null;
  active: boolean;
  createdAt: string;
  redemptions: number;
  discountGivenCents: number;
};

type OfferDraft = {
  key: string;
  kind: OfferRow['kind'];
  title: string;
  summary: string;
  badge: string;
  price: string;
  featured: boolean;
  active: boolean;
  base: OfferRow['base'];
};

type PromoDraft = {
  code: string;
  description: string;
  type: 'percent' | 'amount';
  value: string;
  offerKeys: string[];
  maxRedemptions: string;
  expiresAt: string;
};

const EMPTY_PROMO: PromoDraft = {
  code: '',
  description: '',
  type: 'percent',
  value: '20',
  offerKeys: [],
  maxRedemptions: '',
  expiresAt: '',
};

const KIND_LABEL: Record<OfferRow['kind'], string> = {
  included: 'Free',
  module: 'Module',
  bundle: 'Bundle',
};

function dollars(cents: number): string {
  return (cents / 100).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: cents % 100 ? 2 : 0,
  });
}

function promoDiscount(promo: Pick<PromoRow, 'percentOff' | 'amountOffCents'>): string {
  if (promo.percentOff) return `${promo.percentOff}% off`;
  if (promo.amountOffCents) return `${dollars(promo.amountOffCents)} off`;
  return '';
}

function promoState(promo: PromoRow): { label: string; color: 'success' | 'default' | 'warning' } {
  if (!promo.active) return { label: 'Paused', color: 'default' };
  if (promo.expiresAt && Date.parse(promo.expiresAt) <= Date.now()) return { label: 'Expired', color: 'default' };
  if (promo.maxRedemptions && promo.redemptions >= promo.maxRedemptions) return { label: 'Used up', color: 'warning' };
  return { label: 'Active', color: 'success' };
}

export default function OffersPage() {
  const [offers, setOffers] = useState<OfferRow[]>([]);
  const [promos, setPromos] = useState<PromoRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [offerDraft, setOfferDraft] = useState<OfferDraft | null>(null);
  const [promoDraft, setPromoDraft] = useState<PromoDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/pricing', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not load pricing.');
      setOffers(data.offers ?? []);
      setPromos(data.promos ?? []);
      setSchemaMissing(Boolean(data.schemaMissing));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load pricing.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const paidOffers = offers.filter((offer) => offer.kind !== 'included');

  const saveOffer = async (patch?: Pick<OfferRow, 'key'> & Partial<Pick<OfferRow, 'featured' | 'active'>>) => {
    const row = patch ? offers.find((offer) => offer.key === patch.key) : null;
    const source = row ? { ...row, ...patch } : offerDraft;
    if (!source) return;
    const priceCents = row ? row.priceCents : Math.round(Number(offerDraft?.price) * 100);
    if (!Number.isFinite(priceCents)) {
      setModalError('Enter a price in dollars.');
      return;
    }
    setSaving(true);
    setModalError(null);
    try {
      await sendJson('/api/admin/pricing', 'PATCH', {
        kind: 'offer',
        key: source.key,
        priceCents,
        title: source.title,
        summary: source.summary,
        badge: source.badge,
        featured: source.featured,
        active: source.active,
      });
      await load();
      setNotice(`${source.title} saved. Members see the change within a minute.`);
      setOfferDraft(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not save.';
      if (patch) setError(message);
      else setModalError(message);
    } finally {
      setSaving(false);
    }
  };

  const createPromo = async () => {
    if (!promoDraft) return;
    const value = Number(promoDraft.value);
    if (!Number.isFinite(value) || value <= 0) {
      setModalError('Enter how much the code takes off.');
      return;
    }
    setSaving(true);
    setModalError(null);
    try {
      const { promo } = await sendJson<{ promo: PromoRow }>('/api/admin/pricing', 'POST', {
        code: promoDraft.code,
        description: promoDraft.description,
        ...(promoDraft.type === 'percent'
          ? { percentOff: Math.round(value) }
          : { amountOffCents: Math.round(value * 100) }),
        offerKeys: promoDraft.offerKeys,
        maxRedemptions: promoDraft.maxRedemptions ? Number(promoDraft.maxRedemptions) : null,
        expiresAt: promoDraft.expiresAt ? new Date(promoDraft.expiresAt).toISOString() : null,
      });
      setPromos((current) => [promo, ...current]);
      setNotice(`${promo.code} is live.`);
      setPromoDraft(null);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Could not create the code.');
    } finally {
      setSaving(false);
    }
  };

  const togglePromo = async (promo: PromoRow, active: boolean) => {
    setPromos((current) => current.map((row) => (row.code === promo.code ? { ...row, active } : row)));
    try {
      await sendJson('/api/admin/pricing', 'PATCH', { kind: 'promo', code: promo.code, active });
    } catch (err) {
      setPromos((current) => current.map((row) => (row.code === promo.code ? promo : row)));
      setError(err instanceof Error ? err.message : 'Could not update.');
    }
  };

  if (loading) {
    return (
      <AdminPage>
        <AdminTableSkeleton rows={6} toolbar />
      </AdminPage>
    );
  }

  return (
    <AdminPage>
      <div>
        <Typography type="h4" weight="normal">
          Pricing
        </Typography>
        <Typography type="body-sm" color="muted">
          Prices, featured plan, and what is on sale on the pricing page and in checkout. What each plan unlocks stays
          the same.
        </Typography>
      </div>

      {schemaMissing ? <SchemaMissing file="supabase/040_pricing.sql" /> : null}
      {error ? (
        <Typography type="body-sm" className="text-danger">
          {error}
        </Typography>
      ) : null}
      {notice ? (
        <Typography type="body-sm" color="muted" role="status">
          {notice}
        </Typography>
      ) : null}

      <section className="flex flex-col gap-3">
        <Typography type="body" className="font-medium">
          Plans
        </Typography>
        <div className="overflow-x-auto rounded-2xl border border-border bg-background">
          <table className="w-full min-w-[44rem] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted">
                <th className="px-4 py-3 font-normal">Plan</th>
                <th className="px-4 py-3 font-normal">Type</th>
                <th className="px-4 py-3 font-normal">Price</th>
                <th className="px-4 py-3 font-normal">Featured</th>
                <th className="px-4 py-3 font-normal">On sale</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {offers.map((offer) => {
                const included = offer.kind === 'included';
                const priceChanged = offer.priceCents !== offer.base.priceCents;
                return (
                  <tr key={offer.key} className={offer.active ? '' : 'opacity-60'}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{offer.title}</span>
                        {offer.badge ? (
                          <Chip size="sm" variant="soft" color="accent">
                            {offer.badge}
                          </Chip>
                        ) : null}
                      </div>
                      <p className="mt-0.5 line-clamp-1 max-w-md text-xs text-muted">{offer.summary}</p>
                    </td>
                    <td className="px-4 py-3 text-muted">{KIND_LABEL[offer.kind]}</td>
                    <td className="px-4 py-3 tabular-nums">
                      {offer.price}
                      {priceChanged ? (
                        <span className="ml-1.5 text-xs text-muted line-through">{offer.base.price}</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <Toggle
                        label={`Feature ${offer.title}`}
                        checked={offer.featured}
                        onChange={(featured) => void saveOffer({ key: offer.key, featured })}
                      />
                    </td>
                    <td className="px-4 py-3">
                      {included ? (
                        <span className="text-xs text-muted">Always</span>
                      ) : (
                        <Toggle
                          label={`${offer.title} on sale`}
                          checked={offer.active}
                          onChange={(active) => void saveOffer({ key: offer.key, active })}
                        />
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        isDisabled={schemaMissing}
                        onPress={() => {
                          setModalError(null);
                          setOfferDraft({
                            key: offer.key,
                            kind: offer.kind,
                            title: offer.title,
                            summary: offer.summary,
                            badge: offer.badge,
                            price: String(offer.priceCents / 100),
                            featured: offer.featured,
                            active: offer.active,
                            base: offer.base,
                          });
                        }}
                      >
                        Edit
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <Typography type="body" className="font-medium">
              Promo codes
            </Typography>
            <Typography type="body-sm" color="muted">
              Members enter a code on Access before checkout. Each member can use a code once.
            </Typography>
          </div>
          <Button
            size="sm"
            variant="primary"
            isDisabled={schemaMissing}
            onPress={() => {
              setModalError(null);
              setPromoDraft(EMPTY_PROMO);
            }}
          >
            New code
          </Button>
        </div>

        {promos.length === 0 ? (
          <EmptyState>No promo codes yet. Create one for a launch, a partner, or a win-back email.</EmptyState>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border bg-background">
            <table className="w-full min-w-[48rem] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted">
                  <th className="px-4 py-3 font-normal">Code</th>
                  <th className="px-4 py-3 font-normal">Discount</th>
                  <th className="px-4 py-3 font-normal">Applies to</th>
                  <th className="px-4 py-3 font-normal">Uses</th>
                  <th className="px-4 py-3 font-normal">Expires</th>
                  <th className="px-4 py-3 font-normal">Status</th>
                  <th className="px-4 py-3 font-normal">Active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {promos.map((promo) => {
                  const state = promoState(promo);
                  const appliesTo =
                    promo.offerKeys.length === 0
                      ? 'All plans'
                      : promo.offerKeys
                          .map((key) => offers.find((offer) => offer.key === key)?.title ?? key)
                          .join(', ');
                  return (
                    <tr key={promo.code}>
                      <td className="px-4 py-3">
                        <span className="font-mono font-medium tracking-wide">{promo.code}</span>
                        {promo.description ? <p className="mt-0.5 text-xs text-muted">{promo.description}</p> : null}
                      </td>
                      <td className="px-4 py-3">{promoDiscount(promo)}</td>
                      <td className="max-w-[14rem] px-4 py-3 text-muted">{appliesTo}</td>
                      <td className="px-4 py-3 tabular-nums">
                        {promo.redemptions}
                        {promo.maxRedemptions ? ` / ${promo.maxRedemptions}` : ''}
                        {promo.discountGivenCents ? (
                          <p className="text-xs text-muted">{dollars(promo.discountGivenCents)} given</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-muted tabular-nums">
                        {promo.expiresAt ? formatAdminDate(promo.expiresAt) : 'Never'}
                      </td>
                      <td className="px-4 py-3">
                        <Chip size="sm" variant="soft" color={state.color}>
                          {state.label}
                        </Chip>
                      </td>
                      <td className="px-4 py-3">
                        <Toggle
                          label={`${promo.code} active`}
                          checked={promo.active}
                          onChange={(active) => void togglePromo(promo, active)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        isOpen={offerDraft !== null}
        onClose={() => setOfferDraft(null)}
        title={offerDraft ? `Edit ${offerDraft.base.title}` : 'Edit plan'}
        size="md"
      >
        {offerDraft ? (
          <div className="flex flex-col gap-4">
            {offerDraft.kind !== 'included' ? (
              <Field label="Price (USD)" hint={`Default ${offerDraft.base.price}. One payment, no subscription.`}>
                <input
                  className={fieldClass}
                  inputMode="decimal"
                  value={offerDraft.price}
                  onChange={(e) => setOfferDraft({ ...offerDraft, price: e.target.value.replace(/[^0-9.]/g, '') })}
                />
              </Field>
            ) : null}
            <Field label="Name">
              <input
                className={fieldClass}
                maxLength={60}
                value={offerDraft.title}
                onChange={(e) => setOfferDraft({ ...offerDraft, title: e.target.value })}
              />
            </Field>
            <Field label="Summary">
              <textarea
                className={fieldClass}
                rows={2}
                maxLength={240}
                value={offerDraft.summary}
                onChange={(e) => setOfferDraft({ ...offerDraft, summary: e.target.value })}
              />
            </Field>
            <Field label="Badge" hint="A short tag on the plan card, like “Launch price”. Leave empty for none.">
              <input
                className={fieldClass}
                maxLength={24}
                value={offerDraft.badge}
                onChange={(e) => setOfferDraft({ ...offerDraft, badge: e.target.value })}
              />
            </Field>
            <div className="flex flex-wrap items-center gap-6">
              <label className="flex items-center gap-2 text-sm">
                <Toggle
                  label="Featured"
                  checked={offerDraft.featured}
                  onChange={(featured) => setOfferDraft({ ...offerDraft, featured })}
                />
                Featured
              </label>
              {offerDraft.kind !== 'included' ? (
                <label className="flex items-center gap-2 text-sm">
                  <Toggle
                    label="On sale"
                    checked={offerDraft.active}
                    onChange={(active) => setOfferDraft({ ...offerDraft, active })}
                  />
                  On sale
                </label>
              ) : null}
            </div>
            {modalError ? (
              <Typography type="body-sm" className="text-danger">
                {modalError}
              </Typography>
            ) : null}
            <div className="flex flex-wrap justify-between gap-2">
              <Button
                size="sm"
                variant="ghost"
                onPress={() =>
                  setOfferDraft({
                    ...offerDraft,
                    title: offerDraft.base.title,
                    summary: offerDraft.base.summary,
                    badge: offerDraft.base.badge,
                    price: String(offerDraft.base.priceCents / 100),
                    featured: offerDraft.base.featured,
                  })
                }
              >
                Reset to default
              </Button>
              <div className="flex gap-2">
                <Button size="sm" variant="ghost" onPress={() => setOfferDraft(null)}>
                  Cancel
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  isPending={saving}
                  isDisabled={saving || !offerDraft.title.trim()}
                  onPress={() => void saveOffer()}
                >
                  Save
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal isOpen={promoDraft !== null} onClose={() => setPromoDraft(null)} title="New promo code" size="md">
        {promoDraft ? (
          <div className="flex flex-col gap-4">
            <Field label="Code" hint="Letters and numbers. Members type it in, so keep it short.">
              <input
                className={`${fieldClass} font-mono uppercase tracking-wide`}
                maxLength={32}
                value={promoDraft.code}
                placeholder="SPRING20"
                onChange={(e) =>
                  setPromoDraft({ ...promoDraft, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '') })
                }
              />
            </Field>
            <Field label="Note (admins only)">
              <input
                className={fieldClass}
                maxLength={200}
                value={promoDraft.description}
                placeholder="Spring newsletter"
                onChange={(e) => setPromoDraft({ ...promoDraft, description: e.target.value })}
              />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Discount type">
                <select
                  className={fieldClass}
                  value={promoDraft.type}
                  onChange={(e) => setPromoDraft({ ...promoDraft, type: e.target.value as PromoDraft['type'] })}
                >
                  <option value="percent">Percent off</option>
                  <option value="amount">Dollars off</option>
                </select>
              </Field>
              <Field label={promoDraft.type === 'percent' ? 'Percent' : 'Amount (USD)'}>
                <input
                  className={fieldClass}
                  inputMode="decimal"
                  value={promoDraft.value}
                  onChange={(e) => setPromoDraft({ ...promoDraft, value: e.target.value.replace(/[^0-9.]/g, '') })}
                />
              </Field>
              <Field label="Max uses" hint="Across all members. Empty for no limit.">
                <input
                  className={fieldClass}
                  inputMode="numeric"
                  value={promoDraft.maxRedemptions}
                  onChange={(e) => setPromoDraft({ ...promoDraft, maxRedemptions: e.target.value.replace(/\D/g, '') })}
                />
              </Field>
              <Field label="Expires" hint="Empty to never expire.">
                <input
                  type="datetime-local"
                  className={fieldClass}
                  value={promoDraft.expiresAt}
                  onChange={(e) => setPromoDraft({ ...promoDraft, expiresAt: e.target.value })}
                />
              </Field>
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="pb-1.5 text-sm">Applies to</legend>
              <p className="text-xs text-muted">Leave all unchecked to apply to every plan.</p>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {paidOffers.map((offer) => {
                  const checked = promoDraft.offerKeys.includes(offer.key);
                  return (
                    <label key={offer.key} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setPromoDraft({
                            ...promoDraft,
                            offerKeys: checked
                              ? promoDraft.offerKeys.filter((key) => key !== offer.key)
                              : [...promoDraft.offerKeys, offer.key],
                          })
                        }
                      />
                      {offer.title} <span className="text-muted">{offer.price}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            {modalError ? (
              <Typography type="body-sm" className="text-danger">
                {modalError}
              </Typography>
            ) : null}
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" onPress={() => setPromoDraft(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                variant="primary"
                isPending={saving}
                isDisabled={saving || promoDraft.code.length < 3}
                onPress={() => void createPromo()}
              >
                Create code
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </AdminPage>
  );
}
