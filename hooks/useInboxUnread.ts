'use client';

import { useEffect, useState } from 'react';

export const INBOX_CHANGED_EVENT = 'qhrt:inbox-changed';

/** Unread team replies plus unread broadcasts. Support replies are counted once, as threads. */
export function useInboxUnread(enabled = true): number {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const load = async () => {
      const [support, notes] = await Promise.all([
        fetch('/api/user/support', { cache: 'no-store' })
          .then((res) => (res.ok ? res.json() : { unread: 0 }))
          .catch(() => ({ unread: 0 })),
        fetch('/api/user/notifications', { cache: 'no-store' })
          .then((res) => (res.ok ? res.json() : { notifications: [] }))
          .catch(() => ({ notifications: [] })),
      ]);
      const broadcasts = (Array.isArray(notes.notifications) ? notes.notifications : []).filter(
        (item: { kind?: string; readAt?: string | null }) => item.kind !== 'support' && !item.readAt
      ).length;
      if (!cancelled) setCount((Number(support.unread) || 0) + broadcasts);
    };
    const first = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 60_000);
    const onChange = () => void load();
    window.addEventListener(INBOX_CHANGED_EVENT, onChange);
    return () => {
      cancelled = true;
      window.clearTimeout(first);
      window.clearInterval(timer);
      window.removeEventListener(INBOX_CHANGED_EVENT, onChange);
    };
  }, [enabled]);

  return enabled ? count : 0;
}
