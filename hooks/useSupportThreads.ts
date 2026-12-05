'use client';

import { useCallback, useEffect, useState } from 'react';
import { INBOX_CHANGED_EVENT } from '@/hooks/useInboxUnread';
import type { SupportThread } from '@/lib/supportShared';

async function readJson(res: Response) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Something went wrong.');
  return data;
}

/** The member's support conversations, refreshed every `pollMs` while mounted. */
export function useSupportThreads(pollMs = 15_000) {
  const [threads, setThreads] = useState<SupportThread[]>([]);
  const [threaded, setThreaded] = useState(true);
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const data = await readJson(await fetch('/api/user/support', { cache: 'no-store' }));
      if (Array.isArray(data.threads)) setThreads(data.threads);
      setThreaded(data.threaded !== false);
    } catch {
      // Keep what is on screen; the next poll retries.
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    const tick = () => {
      if (alive && document.visibilityState === 'visible') void refresh();
    };
    const first = window.setTimeout(tick, 0);
    const timer = pollMs > 0 ? window.setInterval(tick, pollMs) : undefined;
    return () => {
      alive = false;
      window.clearTimeout(first);
      if (timer) window.clearInterval(timer);
    };
  }, [pollMs, refresh]);

  const upsert = useCallback((thread: SupportThread) => {
    setThreads((current) =>
      [thread, ...current.filter((item) => item.id !== thread.id)].sort((a, b) =>
        b.lastActivityAt.localeCompare(a.lastActivityAt)
      )
    );
  }, []);

  const start = useCallback(
    async (message: string, contextPath: string | null) => {
      const data = await readJson(
        await fetch('/api/user/support', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message, contextPath }),
        })
      );
      const thread = data.thread as SupportThread;
      upsert(thread);
      return thread;
    },
    [upsert]
  );

  const reply = useCallback(
    async (id: string, body: string) => {
      const data = await readJson(
        await fetch(`/api/user/support/${encodeURIComponent(id)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ body }),
        })
      );
      upsert(data.thread as SupportThread);
    },
    [upsert]
  );

  /** Opens a conversation, which marks the team's replies read. */
  const open = useCallback(
    async (id: string) => {
      const current = threads.find((item) => item.id === id);
      if (current && !current.unreadForMember) return;
      try {
        const data = await readJson(await fetch(`/api/user/support/${encodeURIComponent(id)}`, { cache: 'no-store' }));
        upsert(data.thread as SupportThread);
        window.dispatchEvent(new Event(INBOX_CHANGED_EVENT));
      } catch {
        // Reading still works from the list copy.
      }
    },
    [threads, upsert]
  );

  return { threads, threaded, loaded, refresh, start, reply, open };
}
