'use client';

import { use, useCallback, useEffect, useState } from 'react';
import { Button, Typography } from '@heroui/react';
import { AdminFactsSkeleton } from '@/components/admin/AdminLoaders';
import { AdminPage } from '@/components/admin/AdminShell';
import ErrorState from '@/components/layout/ErrorState';
import Modal from '@/components/ui/Modal';

type Invoice = {
  key: string;
  title: string;
  kind: string;
  reference: string | null;
  at: string | null;
  amountCents: number;
  status: 'paid' | 'granted' | 'expired' | 'open' | 'failed' | 'refunded';
  source: string | null;
};

type Offer = {
  key: string;
  title: string;
  priceCents: number;
  owned: boolean;
  viaProgram?: boolean;
};

type Billing = {
  stripeCustomerId: string | null;
  helcimCustomerCode: string | null;
  spentCents: number;
  invoices: Invoice[];
  offers: Offer[];
};

function money(cents: number): string {
  return (cents / 100).toLocaleString(undefined, { style: 'currency', currency: 'USD' });
}

function formatWhen(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function statusLabel(status: Invoice['status']): string {
  if (status === 'paid') return 'Paid';
  if (status === 'granted') return 'Granted';
  if (status === 'expired') return 'Expired';
  if (status === 'failed') return 'Failed';
  if (status === 'refunded') return 'Refunded';
  return 'Open';
}

export default function UserBillingPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = use(params);
  const [billing, setBilling] = useState<Billing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<{ offer: Offer; action: 'grant' | 'remove' | 'refund' | 'fail' } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    fetch(`/api/admin/users/${userId}`)
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || 'Could not load billing.');
        return json as { billing: Billing };
      })
      .then((payload) => setBilling(payload.billing))
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load billing.'))
      .finally(() => setLoading(false));
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async () => {
    if (!pending) return;
    setBusy(true);
    setNotice(null);
    try {
      const refund = pending.action === 'refund';
      const failing = pending.action === 'fail';
      const granting = pending.action === 'grant';
      const res = await fetch(
        granting || failing
          ? `/api/admin/users/${userId}/billing`
          : `/api/admin/users/${userId}/billing?offer=${encodeURIComponent(pending.offer.key)}${refund ? '&action=refund' : ''}`,
        granting || failing
          ? {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                offerKey: pending.offer.key,
                ...(failing ? { action: 'failed', amountCents: pending.offer.priceCents } : {}),
              }),
            }
          : { method: 'DELETE' }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not update billing.');
      const recorded = json.recorded !== false;
      setNotice(
        granting
          ? `${pending.offer.title} is granted.`
          : failing
            ? recorded
              ? `Failed charge recorded for ${pending.offer.title}. Access was not opened.`
              : `Failed charge noted, but it could not be stored yet. Run supabase/035_billing_payments.sql.`
            : refund
              ? recorded
                ? `${pending.offer.title} is refunded and access is removed.`
                : `${pending.offer.title} access is removed. The refund could not be stored yet.`
              : `${pending.offer.title} access is removed.`
      );
      setPending(null);
      load();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not update billing.');
      setPending(null);
    } finally {
      setBusy(false);
    }
  };

  if (loading && !billing) {
    return (
      <AdminPage>
        <AdminFactsSkeleton />
      </AdminPage>
    );
  }

  if (error || !billing) {
    return (
      <ErrorState
        title="Billing unavailable"
        description={error ?? 'Could not load billing.'}
        onRetry={load}
        homeHref={`/users/${userId}`}
        homeLabel="Account"
      />
    );
  }

  return (
    <AdminPage>
      <div className="flex flex-col gap-10">
        {notice ? <p className="text-sm text-muted">{notice}</p> : null}
        <section className="flex flex-col gap-4">
          <Typography type="body">Payment</Typography>
          <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted">Spent</span>
              <span className="text-sm">{money(billing.spentCents)}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted">Invoices</span>
              <span className="text-sm">{billing.invoices.length}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted">Customer</span>
              <span className="text-sm">
                {billing.stripeCustomerId || billing.helcimCustomerCode || 'No card on file'}
              </span>
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <Typography type="body">Invoices</Typography>
          {billing.invoices.length === 0 ? (
            <p className="text-sm text-muted">No invoices yet.</p>
          ) : (
            <div className="flex flex-col gap-3">
              {billing.invoices.map((invoice) => (
                <div key={invoice.key} className="grid grid-cols-2 items-center gap-x-6 gap-y-2 sm:grid-cols-6">
                  <span className="text-sm">{invoice.reference || '—'}</span>
                  <span className="text-sm">
                    {invoice.title}
                    <span className="block text-xs text-muted">{invoice.kind}</span>
                  </span>
                  <span className="text-sm text-muted">{formatWhen(invoice.at)}</span>
                  <span className="text-sm">{money(invoice.amountCents)}</span>
                  <span className="text-sm">{statusLabel(invoice.status)}</span>
                  <span className="flex flex-wrap gap-2">
                    {invoice.status === 'paid' ? (
                      <Button
                        size="sm"
                        variant="danger-soft"
                        onPress={() => {
                          const offer = billing.offers.find((item) => item.key === invoice.key);
                          if (offer) setPending({ offer, action: 'refund' });
                        }}
                      >
                        Refund
                      </Button>
                    ) : null}
                    {invoice.status === 'paid' || invoice.status === 'granted' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onPress={() => {
                          const offer = billing.offers.find((item) => item.key === invoice.key);
                          if (!offer) return;
                          void fetch(`/api/admin/users/${userId}/billing`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              action: 'receipt',
                              offerKey: offer.key,
                              amountCents: invoice.amountCents,
                            }),
                          })
                            .then(async (res) => {
                              const json = await res.json().catch(() => ({}));
                              if (!res.ok) throw new Error(json.error || 'Could not prepare the receipt.');
                              const email = typeof json.email === 'string' ? json.email : '';
                              const text = typeof json.text === 'string' ? json.text : '';
                              window.location.href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(`QHRT receipt · ${invoice.title}`)}&body=${encodeURIComponent(text)}`;
                            })
                            .catch((err) => setNotice(err instanceof Error ? err.message : 'Could not prepare the receipt.'));
                        }}
                      >
                        Email receipt
                      </Button>
                    ) : null}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="flex flex-col gap-4">
          <Typography type="body">Manage access</Typography>
          <div className="flex flex-col gap-2">
            {billing.offers.map((offer) => (
              <div key={offer.key} className="flex items-center justify-between gap-4 rounded-xl bg-default/30 px-4 py-3">
                <div className="flex flex-col">
                  <span className="text-sm">{offer.title}</span>
                  <span className="text-xs text-muted">
                    {offer.viaProgram ? 'Included in Everything' : offer.owned ? 'On this account' : money(offer.priceCents)}
                  </span>
                </div>
                {offer.viaProgram ? null : (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant={offer.owned ? 'danger-soft' : 'outline'}
                      onPress={() => setPending({ offer, action: offer.owned ? 'remove' : 'grant' })}
                    >
                      {offer.owned ? 'Remove' : 'Grant'}
                    </Button>
                    {offer.owned ? null : (
                      <Button size="sm" variant="outline" onPress={() => setPending({ offer, action: 'fail' })}>
                        Record failed charge
                      </Button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>

      <Modal
        isOpen={pending != null}
        onClose={() => {
          if (!busy) setPending(null);
        }}
        title={
          pending?.action === 'remove'
            ? 'Remove access'
            : pending?.action === 'refund'
              ? 'Refund'
              : pending?.action === 'fail'
                ? 'Record a failed charge'
                : 'Grant access'
        }
        size="sm"
      >
        {pending ? (
          <div>
            <Typography type="body-sm" color="muted" className="mb-6">
              {pending.action === 'refund'
                ? `This refunds ${pending.offer.title}, removes access, and keeps the charge on the payment history.`
                : pending.action === 'fail'
                  ? `This records that the charge for ${pending.offer.title} failed. Access stays closed.`
                  : pending.action === 'remove'
                    ? `This takes ${pending.offer.title} off the account without recording a refund.`
                    : `This opens ${pending.offer.title} on the account without a charge.`}
            </Typography>
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="outline" isDisabled={busy} onPress={() => setPending(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                variant={pending.action === 'remove' || pending.action === 'refund' ? 'danger' : 'primary'}
                isDisabled={busy}
                onPress={() => void run()}
              >
                {busy
                  ? 'Working…'
                  : pending.action === 'remove'
                    ? 'Remove'
                    : pending.action === 'refund'
                      ? 'Refund'
                      : pending.action === 'fail'
                        ? 'Record failure'
                        : 'Grant'}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </AdminPage>
  );
}
