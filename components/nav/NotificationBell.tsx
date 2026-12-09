'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon, Notification01Icon } from '@hugeicons/core-free-icons';
import { useLocale } from '@/context/LocaleContext';
import { INBOX_CHANGED_EVENT } from '@/hooks/useInboxUnread';
import { useSession } from '@/hooks/useSession';
import {
  buildMemberNudges,
  readSeenNudgeIds,
  writeSeenNudgeIds,
  type MemberNudge,
} from '@/lib/memberNudges';
import type { MemberNotification } from '@/app/api/user/notifications/route';
import type { HomeActivityItem, HomeNext } from '@/lib/home';
import type { GentlePresence } from '@/lib/gentlePresence';

const POLL_MS = 60_000;

type BellItem = {
  id: string;
  title: string;
  body: string;
  href: string | null;
  createdAt: string;
  readAt: string | null;
  source: 'inbox' | 'nudge';
};

function timeAgo(value: string): string {
  const diff = Date.now() - Date.parse(value);
  if (!Number.isFinite(diff)) return '';
  const minutes = Math.round(diff / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function NotificationBell() {
  const { t } = useLocale();
  const { session } = useSession();
  const userId = session?.user?.id;
  const [open, setOpen] = useState(false);
  const [inbox, setInbox] = useState<MemberNotification[]>([]);
  const [nudges, setNudges] = useState<MemberNudge[]>([]);
  const [seenNudgeIds, setSeenNudgeIds] = useState<string[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);

  const loadInbox = useCallback(async () => {
    try {
      const res = await fetch('/api/user/notifications', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { notifications: MemberNotification[] };
      setInbox(data.notifications ?? []);
    } catch {}
  }, []);

  const loadNudges = useCallback(async () => {
    if (!session?.user) return;
    try {
      const res = await fetch('/api/user/dashboard', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        next?: HomeNext;
        activity?: HomeActivityItem[];
        gentlePresence?: GentlePresence;
      };
      setNudges(
        buildMemberNudges({
          user: session.user,
          next: data.next,
          presence: data.gentlePresence,
          activity: data.activity,
          welcomeText: t('home.notificationsWelcome'),
        })
      );
    } catch {}
  }, [session?.user, t]);

  useEffect(() => {
    setSeenNudgeIds(readSeenNudgeIds(userId));
  }, [userId]);

  useEffect(() => {
    const first = window.setTimeout(() => {
      void loadInbox();
      void loadNudges();
    }, 0);
    const timer = window.setInterval(() => void loadInbox(), POLL_MS);
    const onChange = () => void loadInbox();
    window.addEventListener(INBOX_CHANGED_EVENT, onChange);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      window.removeEventListener(INBOX_CHANGED_EVENT, onChange);
    };
  }, [loadInbox, loadNudges]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const items: BellItem[] = [
    ...nudges.map((item) => ({
      id: item.id,
      title: item.title,
      body: item.body,
      href: item.href,
      createdAt: new Date().toISOString(),
      readAt: seenNudgeIds.includes(item.id) ? new Date().toISOString() : null,
      source: 'nudge' as const,
    })),
    ...inbox.map((item) => ({
      id: item.id,
      title: item.title,
      body: item.body,
      href: item.href,
      createdAt: item.createdAt,
      readAt: item.readAt,
      source: 'inbox' as const,
    })),
  ];
  const unread = items.filter((item) => !item.readAt).length;

  const markNudgesSeen = (ids: string[]) => {
    if (!userId || ids.length === 0) return;
    const nextSeen = [...new Set([...seenNudgeIds, ...ids])];
    setSeenNudgeIds(nextSeen);
    writeSeenNudgeIds(userId, nextSeen);
  };

  const markInboxRead = async (ids: string[] | 'all') => {
    const now = new Date().toISOString();
    setInbox((rows) =>
      rows.map((row) => (ids === 'all' || ids.includes(row.id) ? { ...row, readAt: row.readAt ?? now } : row))
    );
    await fetch('/api/user/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ids === 'all' ? { all: true } : { ids }),
    }).catch(() => undefined);
    window.dispatchEvent(new Event(INBOX_CHANGED_EVENT));
  };

  const markAllRead = () => {
    markNudgesSeen(nudges.map((item) => item.id));
    void markInboxRead('all');
  };

  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) markNudgesSeen(nudges.map((item) => item.id));
    wasOpen.current = open;
  }, [open, nudges, userId, seenNudgeIds]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="relative grid size-10 place-items-center rounded-full text-foreground transition-colors hover:bg-foreground/5"
      >
        <HugeiconsIcon icon={Notification01Icon} size={26} strokeWidth={1.75} />
        {unread > 0 ? (
          <span className="absolute top-0.5 right-0.5 grid min-w-4 place-items-center rounded-full bg-brand px-1 text-[10px] leading-4 font-medium text-white tabular-nums">
            {unread > 9 ? '9+' : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-border bg-background shadow-[0_18px_40px_-18px_rgba(15,23,42,0.45)]">
          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-sm font-medium">Notifications</span>
            {unread > 0 ? (
              <button
                type="button"
                onClick={markAllRead}
                className="text-xs text-muted transition-colors hover:text-foreground"
              >
                Mark all read
              </button>
            ) : null}
          </div>
          {items.length === 0 ? (
            <p className="px-4 pb-6 pt-2 text-sm text-muted">
              Nothing new. Updates from the QHRT team show up here.
            </p>
          ) : (
            <ul className="max-h-[60vh] overflow-y-auto border-t border-border">
              {items.map((item) => {
                const content = (
                  <span className="flex gap-3">
                    <span
                      aria-hidden
                      className={`mt-1.5 size-2 shrink-0 rounded-full ${item.readAt ? 'bg-transparent' : 'bg-brand'}`}
                    />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-sm font-medium">{item.title}</span>
                      {item.body ? (
                        <span className="text-sm text-muted whitespace-pre-line">{item.body}</span>
                      ) : null}
                      <span className="flex items-center gap-1 text-xs text-muted">
                        {item.source === 'nudge' ? 'For you' : timeAgo(item.createdAt)}
                        {item.href ? (
                          <>
                            {' · Open'}
                            <HugeiconsIcon icon={ArrowRight01Icon} size={12} strokeWidth={1.75} />
                          </>
                        ) : null}
                      </span>
                    </span>
                  </span>
                );
                const onClick = () => {
                  if (item.source === 'inbox' && !item.readAt) void markInboxRead([item.id]);
                  if (item.source === 'nudge') markNudgesSeen([item.id]);
                  if (item.href) setOpen(false);
                };
                return (
                  <li key={`${item.source}:${item.id}`} className="border-b border-border last:border-b-0">
                    {item.href ? (
                      <Link
                        href={item.href}
                        onClick={onClick}
                        className="block px-4 py-3 transition-colors hover:bg-default/30"
                      >
                        {content}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={onClick}
                        className="block w-full px-4 py-3 text-left transition-colors hover:bg-default/30"
                      >
                        {content}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <Link
            href="/profile?tab=inbox"
            onClick={() => setOpen(false)}
            className="flex items-center justify-center gap-1 border-t border-border px-4 py-2.5 text-xs text-muted transition-colors hover:bg-default/30 hover:text-foreground"
          >
            Open inbox
            <HugeiconsIcon icon={ArrowRight01Icon} size={12} strokeWidth={1.75} />
          </Link>
        </div>
      ) : null}
    </div>
  );
}
