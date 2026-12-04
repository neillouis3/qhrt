'use client';

import { useState } from 'react';

export type AppliedPromo = {
  code: string;
  label: string;
  offers: { key: string; title: string; price: string }[];
};

type Props = {
  applied: AppliedPromo | null;
  onChange: (promo: AppliedPromo | null) => void;
};

export function PromoCodeField({ applied, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apply = async () => {
    const value = code.trim();
    if (!value) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/billing/promo?code=${encodeURIComponent(value)}`);
      const data = (await res.json().catch(() => ({}))) as Partial<AppliedPromo> & { error?: string };
      if (!res.ok || !data.code) throw new Error(data.error ?? 'That code is not valid.');
      onChange({ code: data.code, label: data.label ?? '', offers: data.offers ?? [] });
      setCode('');
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That code is not valid.');
    } finally {
      setBusy(false);
    }
  };

  if (applied) {
    return (
      <div
        className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-success/30 bg-success/5 px-4 py-3 text-sm"
        role="status"
      >
        <span className="font-medium text-foreground">
          {applied.code} · {applied.label}
        </span>
        <span className="text-muted">
          {applied.offers.map((offer) => `${offer.title} ${offer.price}`).join(' · ')}
        </span>
        <button
          type="button"
          className="ml-auto text-sm text-muted underline-offset-4 hover:text-foreground hover:underline"
          onClick={() => onChange(null)}
        >
          Remove
        </button>
      </div>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        className="self-start text-sm text-muted underline-offset-4 hover:text-foreground hover:underline"
        onClick={() => setOpen(true)}
      >
        Have a promo code?
      </button>
    );
  }

  return (
    <form
      className="flex max-w-md flex-col gap-1.5"
      onSubmit={(event) => {
        event.preventDefault();
        void apply();
      }}
    >
      <div className="flex gap-2">
        <input
          autoFocus
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
          placeholder="Promo code"
          aria-label="Promo code"
          maxLength={32}
          className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-sm uppercase tracking-wide text-foreground outline-none focus:border-accent"
        />
        <button
          type="submit"
          disabled={busy || !code.trim()}
          className="rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
        >
          {busy ? 'Checking…' : 'Apply'}
        </button>
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </form>
  );
}
