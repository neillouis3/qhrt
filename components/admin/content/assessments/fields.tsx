import type { ReactNode } from 'react';

export const inputClass =
  'w-full rounded-xl bg-default/40 px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted focus:ring-2 focus:ring-brand/30';

export const primaryButtonClass =
  'rounded-xl bg-primary px-4 py-2 text-sm text-white transition-opacity hover:opacity-90 disabled:opacity-50';

export const secondaryButtonClass =
  'rounded-xl bg-default/40 px-4 py-2 text-sm text-foreground transition-colors hover:bg-default/60 disabled:opacity-50';

export const smallButtonClass =
  'rounded-lg bg-default/40 px-2.5 py-1 text-xs text-foreground transition-colors hover:bg-default/60 disabled:opacity-40';

export function Field({
  label,
  required,
  hint,
  children,
  className,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className ?? ''}`}>
      <span className="block text-sm font-medium mb-1.5">
        {label} {required && <span className="text-red-500">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function PlusIcon() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
    </svg>
  );
}
