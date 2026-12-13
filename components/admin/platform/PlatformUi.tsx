'use client';

import type { ReactNode } from 'react';
import { Typography } from '@heroui/react';

export function formatAdminDate(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function SchemaMissing({ file }: { file: string }) {
  return (
    <div className="rounded-2xl bg-warning/10 px-4 py-3 text-sm">
      <span className="font-medium">Database setup needed.</span>{' '}
      <span className="text-muted">
        Run <code className="rounded bg-default/50 px-1">{file}</code> in the Supabase SQL Editor, then refresh. Until
        then this page shows defaults and cannot save.
      </span>
    </div>
  );
}

export function SettingsCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-1 rounded-2xl border border-border bg-background px-5 py-4">
      <header className="flex flex-col gap-0.5 pb-2">
        <Typography type="body" className="font-medium">
          {title}
        </Typography>
        {description ? (
          <Typography type="body-sm" color="muted">
            {description}
          </Typography>
        ) : null}
      </header>
      <div className="flex flex-col divide-y divide-border">{children}</div>
    </section>
  );
}

export function SettingRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0 flex-1">
        <Typography type="body-sm">{label}</Typography>
        {description ? (
          <Typography type="body-xs" color="muted" className="mt-0.5">
            {description}
          </Typography>
        ) : null}
      </div>
      {children ? <div className="shrink-0">{children}</div> : null}
    </div>
  );
}

export function FilterPills<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { id: T; label: string }[];
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          onClick={() => onChange(option.id)}
          className={`rounded-full px-3 py-1.5 text-xs transition-colors ${
            value === option.id ? 'bg-foreground text-background' : 'bg-default/40 text-muted hover:text-foreground'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl bg-default/25 px-6 py-10 text-center">
      <Typography type="body-sm" color="muted">
        {children}
      </Typography>
    </div>
  );
}

export const fieldClass =
  'w-full rounded-xl bg-default/30 px-3.5 py-2.5 text-sm leading-6 outline-none placeholder:text-muted/70 focus:bg-default/45 disabled:opacity-60';

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm">{label}</span>
      {children}
      {hint ? <span className="text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

export async function sendJson<T = Record<string, unknown>>(
  url: string,
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  body: unknown
): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Something went wrong.');
  return data as T;
}
