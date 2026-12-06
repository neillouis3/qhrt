'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import {
  Alert02Icon,
  ArrowRight01Icon,
  Award01Icon,
  BookOpen01Icon,
  Calendar03Icon,
  Cancel01Icon,
  FavouriteIcon,
  GiftIcon,
  InformationCircleIcon,
  Leaf01Icon,
  Megaphone01Icon,
  Moon02Icon,
  Notification01Icon,
  SparklesIcon,
  StarIcon,
} from '@hugeicons/core-free-icons';
import type { Announcement, AnnouncementIcon, AnnouncementTone } from '@/lib/announcements';

export const ANNOUNCEMENT_ICON_SVG: Record<AnnouncementIcon, { svg: IconSvgElement; label: string }> = {
  megaphone: { svg: Megaphone01Icon, label: 'Megaphone' },
  sparkles: { svg: SparklesIcon, label: 'Sparkles' },
  book: { svg: BookOpen01Icon, label: 'Book' },
  gift: { svg: GiftIcon, label: 'Gift' },
  calendar: { svg: Calendar03Icon, label: 'Calendar' },
  bell: { svg: Notification01Icon, label: 'Bell' },
  heart: { svg: FavouriteIcon, label: 'Heart' },
  leaf: { svg: Leaf01Icon, label: 'Leaf' },
  moon: { svg: Moon02Icon, label: 'Moon' },
  star: { svg: StarIcon, label: 'Star' },
  award: { svg: Award01Icon, label: 'Award' },
  info: { svg: InformationCircleIcon, label: 'Info' },
  alert: { svg: Alert02Icon, label: 'Alert' },
};

const DISMISSED_KEY_PREFIX = 'home-announcement-dismissed:';

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readDismissed(key: string, id: string | undefined): boolean {
  if (!id) return true;
  try {
    return (localStorage.getItem(key) ?? '').split(',').includes(id);
  } catch {
    return false;
  }
}

export const TONE_CLASS: Record<AnnouncementTone, { wrap: string; icon: string; link: string }> = {
  info: { wrap: 'bg-accent/10', icon: 'bg-accent/15 text-accent', link: 'text-accent' },
  success: { wrap: 'bg-success/10', icon: 'bg-success/15 text-success', link: 'text-success' },
  warning: { wrap: 'bg-warning/10', icon: 'bg-warning/20 text-warning', link: 'text-warning' },
};

export function AnnouncementBanner({
  announcement,
  onDismiss,
}: {
  announcement: Pick<Announcement, 'title' | 'body' | 'ctaLabel' | 'ctaHref' | 'tone' | 'dismissible'> &
    Partial<Pick<Announcement, 'icon'>>;
  onDismiss?: () => void;
}) {
  const tone = TONE_CLASS[announcement.tone];
  const icon = ANNOUNCEMENT_ICON_SVG[announcement.icon ?? 'megaphone'] ?? ANNOUNCEMENT_ICON_SVG.megaphone;
  const external = announcement.ctaHref?.startsWith('http');
  return (
    <div className={`flex items-center gap-3 rounded-2xl py-3 pl-4 pr-2 text-sm ${tone.wrap}`}>
      <span className={`grid size-8 shrink-0 place-items-center rounded-full ${tone.icon}`}>
        <HugeiconsIcon icon={icon.svg} size={16} strokeWidth={1.75} />
      </span>
      <p className="min-w-0 flex-1">
        <span className="font-medium">{announcement.title}</span>
        {announcement.body ? <span className="hidden text-muted sm:inline"> · {announcement.body}</span> : null}
      </p>
      {announcement.ctaHref && announcement.ctaLabel ? (
        <Link
          href={announcement.ctaHref}
          target={external ? '_blank' : undefined}
          rel={external ? 'noreferrer' : undefined}
          className={`group flex shrink-0 items-center gap-1 font-medium transition-colors hover:text-foreground ${tone.link}`}
        >
          {announcement.ctaLabel}
          <HugeiconsIcon
            icon={ArrowRight01Icon}
            size={16}
            strokeWidth={1.75}
            className="transition-transform group-hover:translate-x-0.5"
          />
        </Link>
      ) : null}
      {announcement.dismissible ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss announcement"
          className="grid size-8 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-default/40 hover:text-foreground"
        >
          <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={1.75} />
        </button>
      ) : (
        <span className="w-2" />
      )}
    </div>
  );
}

export default function HomeAnnouncement({ userId }: { userId?: string }) {
  const key = `${DISMISSED_KEY_PREFIX}${userId ?? 'guest'}`;
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const dismissed = useSyncExternalStore(
    subscribe,
    () => readDismissed(key, announcement?.id) && announcement?.dismissible !== false,
    () => true
  );

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void fetch('/api/announcements', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : { announcement: null }))
      .then((data) => {
        if (!cancelled) setAnnouncement((data.announcement as Announcement | null) ?? null);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (!announcement || dismissed) return null;

  const dismiss = () => {
    try {
      const seen = (localStorage.getItem(key) ?? '').split(',').filter(Boolean);
      localStorage.setItem(key, [...seen, announcement.id].slice(-20).join(','));
    } catch {}
    listeners.forEach((listener) => listener());
  };

  return <AnnouncementBanner announcement={announcement} onDismiss={dismiss} />;
}
