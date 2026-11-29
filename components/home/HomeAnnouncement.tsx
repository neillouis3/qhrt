'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon, Cancel01Icon, Megaphone01Icon } from '@hugeicons/core-free-icons';

const ANNOUNCEMENT = {
  id: 'emotional-resiliency-launch',
  title: 'New module: Emotional Resiliency Education',
  description: 'Six short chapters on bouncing back from hard days.',
  cta: 'Take a look',
  href: '/modules/emotional-resiliency',
};

const DISMISSED_KEY_PREFIX = 'home-announcement-dismissed:';

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readDismissed(key: string): boolean {
  try {
    return localStorage.getItem(key) === ANNOUNCEMENT.id;
  } catch {
    return false;
  }
}

export default function HomeAnnouncement({ userId }: { userId?: string }) {
  const key = `${DISMISSED_KEY_PREFIX}${userId ?? 'guest'}`;
  const dismissed = useSyncExternalStore(subscribe, () => readDismissed(key), () => true);

  if (dismissed) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(key, ANNOUNCEMENT.id);
    } catch {}
    listeners.forEach((listener) => listener());
  };

  return (
    <div className="flex items-center gap-3 rounded-2xl bg-accent/10 py-3 pl-4 pr-2 text-sm">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent/15 text-accent">
        <HugeiconsIcon icon={Megaphone01Icon} size={16} strokeWidth={1.75} />
      </span>
      <p className="min-w-0 flex-1">
        <span className="font-medium">{ANNOUNCEMENT.title}</span>
        <span className="hidden text-muted sm:inline"> · {ANNOUNCEMENT.description}</span>
      </p>
      <Link
        href={ANNOUNCEMENT.href}
        className="group flex shrink-0 items-center gap-1 font-medium text-accent transition-colors hover:text-foreground"
      >
        {ANNOUNCEMENT.cta}
        <HugeiconsIcon
          icon={ArrowRight01Icon}
          size={16}
          strokeWidth={1.75}
          className="transition-transform group-hover:translate-x-0.5"
        />
      </Link>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss announcement"
        className="grid size-8 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-default/40 hover:text-foreground"
      >
        <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={1.75} />
      </button>
    </div>
  );
}
