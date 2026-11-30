'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon, InformationCircleIcon } from '@hugeicons/core-free-icons';

const PREFIX = 'qhrt-admin-notice:';
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function isDismissed(id: string) {
  try {
    return localStorage.getItem(PREFIX + id) === '1';
  } catch {
    return false;
  }
}

function dismiss(id: string) {
  try {
    localStorage.setItem(PREFIX + id, '1');
  } catch {
    // Private mode. The notice closes until the next visit.
  }
  listeners.forEach((listener) => listener());
}

export function AdminNotice({
  id,
  title,
  detail,
  actionLabel,
  href,
  onAction,
}: {
  id: string;
  title: string;
  detail: string;
  actionLabel: string;
  href?: string;
  onAction?: () => void;
}) {
  const hidden = useSyncExternalStore(subscribe, () => isDismissed(id), () => true);
  if (hidden) return null;

  const actionClass =
    'inline-flex shrink-0 items-center rounded-lg bg-foreground px-3.5 py-2 text-sm font-medium text-background transition-opacity hover:opacity-90';

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-sky-50 px-3 py-3 sm:flex-nowrap sm:px-4 dark:bg-sky-950/40">
      <span className="grid size-9 shrink-0 place-items-center text-sky-700 dark:text-sky-200">
        <HugeiconsIcon icon={InformationCircleIcon} size={22} strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        <p className="text-sm text-muted">{detail}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {href ? (
          <Link href={href} className={actionClass}>
            {actionLabel}
          </Link>
        ) : (
          <button type="button" className={actionClass} onClick={onAction}>
            {actionLabel}
          </button>
        )}
        <button
          type="button"
          aria-label="Dismiss"
          onClick={() => dismiss(id)}
          className="grid size-9 place-items-center rounded-lg border border-foreground/15 bg-background text-foreground transition-colors hover:bg-default/40"
        >
          <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}
