'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Typography, buttonVariants } from '@heroui/react';
import Modal from '@/components/ui/Modal';
import type { MemberReflection } from '@/app/api/user/reflections/route';

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function RatingShift({ before, after }: { before: number | null; after: number | null }) {
  if (before === null) return null;
  const end = after ?? before;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between text-xs text-muted">
        <span>Frustration</span>
        <span className="tabular-nums">
          <span className="text-foreground">{before}</span>
          {after !== null ? (
            <>
              {' to '}
              <span className="font-medium text-foreground">{after}</span>
            </>
          ) : null}
          {' of 10'}
        </span>
      </div>
      <div className="relative h-1.5 overflow-hidden rounded-full bg-default/40">
        <span className="absolute inset-y-0 left-0 rounded-full bg-default" style={{ width: `${before * 10}%` }} />
        <span
          className="absolute inset-y-0 left-0 rounded-full bg-brand transition-[width]"
          style={{ width: `${end * 10}%` }}
        />
      </div>
    </div>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-muted">{label}</span>
      <div className="text-sm leading-6">{children}</div>
    </div>
  );
}

export default function ProfileReflections() {
  const [items, setItems] = useState<MemberReflection[] | null>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<MemberReflection | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/user/reflections', { signal: controller.signal, cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not load your reflections.');
        setItems(data.reflections ?? []);
      })
      .catch((err) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Could not load your reflections.');
      });
    return () => controller.abort();
  }, []);

  if (error) return <p className="text-sm text-danger">{error}</p>;
  if (!items) return <div className="h-40 animate-pulse rounded-2xl bg-default/30" />;

  const completed = items.filter((item) => item.status === 'COMPLETED');
  const unfinished = items.filter((item) => item.status === 'ACTIVE');
  const shifts = completed.filter((item) => item.before !== null && item.after !== null);
  const averageDrop =
    shifts.length > 0
      ? Math.round((shifts.reduce((sum, item) => sum + (item.before! - item.after!), 0) / shifts.length) * 10) / 10
      : null;

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-2xl bg-default/25 px-6 py-8">
        <Typography type="h6">
          No reflections yet
        </Typography>
        <Typography type="body-sm" color="muted" className="max-w-lg">
          A Guided QHRT Reflection walks you through one theme: an evening picture, a morning picture, breathing, and a
          new perspective to try. Each one you finish is kept here so you can look back on what shifted.
        </Typography>
        <Link href="/modules/sleep/themes" className={buttonVariants({ size: 'sm', variant: 'primary' })}>
          Start a reflection
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Finished', value: String(completed.length) },
          { label: 'In progress', value: String(unfinished.length) },
          { label: 'Average shift', value: averageDrop !== null ? `-${averageDrop}` : '–' },
        ].map((stat) => (
          <div key={stat.label} className="flex flex-col gap-0.5 rounded-2xl bg-default/25 px-4 py-3">
            <span className="text-2xl tracking-tight tabular-nums">{stat.value}</span>
            <span className="text-xs text-muted">{stat.label}</span>
          </div>
        ))}
      </div>

      {unfinished.length > 0 ? (
        <section className="flex flex-col gap-3">
          <Typography type="h5" weight="normal">
            Pick up where you left off
          </Typography>
          <ul className="flex flex-col gap-2">
            {unfinished.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border px-4 py-3"
              >
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium">{item.theme}</span>
                  <span className="text-xs text-muted">
                    {item.domainLabel} · started {formatDate(item.createdAt)}
                  </span>
                </div>
                <Link href={item.continueHref} className={buttonVariants({ size: 'sm', variant: 'outline' })}>
                  Continue
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {completed.length > 0 ? (
        <section className="flex flex-col gap-3">
          <Typography type="h5" weight="normal">
            Finished reflections
          </Typography>
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {completed.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setOpen(item)}
                  className="flex h-full w-full flex-col gap-3 rounded-2xl border border-border p-4 text-left transition-colors hover:bg-default/20"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-sm font-medium">{item.theme}</span>
                      <span className="text-xs text-muted">
                        {item.domainLabel} · {formatDate(item.updatedAt)}
                      </span>
                    </div>
                    {item.observation ? (
                      <span className="shrink-0 rounded-full bg-default/40 px-2.5 py-0.5 text-xs">
                        {item.observation}
                      </span>
                    ) : null}
                  </div>
                  <RatingShift before={item.before} after={item.after} />
                  {item.perspective ? (
                    <p className="line-clamp-2 border-l-2 border-brand/40 pl-3 text-sm leading-6 text-foreground/85">
                      {item.perspective}
                    </p>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Modal isOpen={open !== null} onClose={() => setOpen(null)} title={open?.theme ?? 'Reflection'} size="md">
        {open ? (
          <div className="flex flex-col gap-5">
            <span className="text-xs text-muted">
              Guided QHRT Reflection · {open.domainLabel} · {formatDate(open.updatedAt)}
            </span>
            {open.statement ? <Detail label="Statement you chose">{open.statement}</Detail> : null}
            <RatingShift before={open.before} after={open.after} />
            {open.ratings.length > 2 ? (
              <Detail label="Every rating">
                <span className="tabular-nums">{open.ratings.join(' → ')}</span>
              </Detail>
            ) : null}
            {open.perspective ? <Detail label="Perspective to try">{open.perspective}</Detail> : null}
            {open.observation ? (
              <Detail label="What you noticed afterwards">
                {open.observation}
                {open.observationNote ? (
                  <p className="mt-1 text-muted whitespace-pre-line">{open.observationNote}</p>
                ) : null}
              </Detail>
            ) : null}
            {open.nextStep ? <Detail label="Next step">{open.nextStep}</Detail> : null}
            <div className="flex justify-end">
              <Link href={open.againHref} className={buttonVariants({ size: 'sm', variant: 'outline' })}>
                Explore another theme
              </Link>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
