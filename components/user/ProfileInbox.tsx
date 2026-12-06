'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Button, Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, Mail01Icon, Notification03Icon } from '@hugeicons/core-free-icons';
import { ChatThread } from '@/components/support/ChatThread';
import { useAppSettings } from '@/hooks/useAppSettings';
import { INBOX_CHANGED_EVENT } from '@/hooks/useInboxUnread';
import { useSupportThreads } from '@/hooks/useSupportThreads';
import { formatChatTime, threadTitle, type SupportThread } from '@/lib/supportShared';
import type { MemberNotification } from '@/app/api/user/notifications/route';

type Filter = 'all' | 'messages' | 'updates';

type Item =
  | { key: string; type: 'thread'; at: string; unread: boolean; thread: SupportThread }
  | { key: string; type: 'note'; at: string; unread: boolean; note: MemberNotification };

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'messages', label: 'Messages' },
  { id: 'updates', label: 'Updates' },
];

export default function ProfileInbox({
  initialThread,
  onThreadChange,
}: {
  initialThread: string | null;
  onThreadChange?: (threadId: string | null) => void;
}) {
  const settings = useAppSettings();
  const { threads, threaded, loaded, start, reply, open } = useSupportThreads(20_000);
  const [notes, setNotes] = useState<MemberNotification[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<string | null>(initialThread ? `thread:${initialThread}` : null);

  const loadNotes = useCallback(async () => {
    const res = await fetch('/api/user/notifications', { cache: 'no-store' }).catch(() => null);
    if (!res?.ok) return;
    const data = await res.json().catch(() => ({}));
    if (Array.isArray(data.notifications)) {
      setNotes((data.notifications as MemberNotification[]).filter((item) => item.kind !== 'support'));
    }
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => void loadNotes(), 0);
    return () => window.clearTimeout(first);
  }, [loadNotes]);

  useEffect(() => {
    if (initialThread && loaded) void open(initialThread);
    // Only when arriving from a deep link.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialThread, loaded]);

  const items = useMemo<Item[]>(() => {
    const list: Item[] = [
      ...threads.map((thread) => ({
        key: `thread:${thread.id}`,
        type: 'thread' as const,
        at: thread.lastActivityAt,
        unread: thread.unreadForMember,
        thread,
      })),
      ...notes.map((note) => ({
        key: `note:${note.id}`,
        type: 'note' as const,
        at: note.createdAt,
        unread: !note.readAt,
        note,
      })),
    ];
    return list
      .filter((item) => filter === 'all' || (filter === 'messages' ? item.type === 'thread' : item.type === 'note'))
      .sort((a, b) => b.at.localeCompare(a.at));
  }, [threads, notes, filter]);

  const currentThread = threads.find((thread) => `thread:${thread.id}` === selected) ?? null;
  const currentNote = notes.find((note) => `note:${note.id}` === selected) ?? null;

  const choose = (item: Item) => {
    setSelected(item.key);
    if (item.type === 'thread') {
      onThreadChange?.(item.thread.id);
      void open(item.thread.id);
    } else {
      onThreadChange?.(null);
      if (!item.note.readAt) {
        setNotes((list) =>
          list.map((note) => (note.id === item.note.id ? { ...note, readAt: new Date().toISOString() } : note))
        );
        void fetch('/api/user/notifications', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: [item.note.id] }),
        }).then(() => window.dispatchEvent(new Event(INBOX_CHANGED_EVENT)));
      }
    }
  };

  const back = () => {
    setSelected(null);
    onThreadChange?.(null);
  };

  const detail = (() => {
    if (selected === 'new') {
      return (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <Typography type="h6">
              New message to the QHRT team
            </Typography>
            <Typography type="body-sm" color="muted">
              Ask about a chapter, an exercise, or your account. A real person reads every message.
            </Typography>
          </div>
          <ChatThread
            entries={[]}
            viewer="member"
            placeholder="Write your message…"
            composerHint="Usually replies within a day. You will get a notification."
            onSend={async (body) => {
              const thread = await start(body, '/profile');
              setSelected(`thread:${thread.id}`);
              onThreadChange?.(thread.id);
            }}
          />
        </div>
      );
    }
    if (currentNote) {
      return (
        <article className="flex flex-col gap-3">
          <span className="text-xs text-muted">From QHRT · {formatChatTime(currentNote.createdAt)}</span>
          <Typography type="h6">
            {currentNote.title}
          </Typography>
          {currentNote.body ? (
            <p className="text-sm leading-6 whitespace-pre-line text-foreground/90">{currentNote.body}</p>
          ) : null}
          {currentNote.href ? (
            <Link href={currentNote.href} className="w-fit text-sm text-brand hover:opacity-80">
              Open
            </Link>
          ) : null}
        </article>
      );
    }
    if (!currentThread) {
      return (
        <div className="grid flex-1 place-items-center px-6 py-16 text-center">
          <div className="flex max-w-xs flex-col items-center gap-2">
            <HugeiconsIcon icon={Mail01Icon} size={28} strokeWidth={1.25} className="text-muted" />
            <Typography type="body-sm" color="muted">
              Choose a conversation or update to read it.
            </Typography>
          </div>
        </div>
      );
    }
    const thread = currentThread;
    return (
      <div className="flex min-h-0 flex-col gap-4">
        <div className="flex flex-col gap-0.5 border-b border-border pb-3">
          <Typography type="h6">
            {threadTitle(thread)}
          </Typography>
          <span className="text-xs text-muted">
            Conversation with the QHRT team · started {formatChatTime(thread.createdAt)}
            {thread.status === 'closed' ? ' · closed' : ''}
          </span>
        </div>
        <ChatThread
          entries={thread.entries}
          viewer="member"
          maxHeightClass="max-h-[28rem]"
          onSend={(body) => reply(thread.id, body)}
          disabledReason={
            !settings.supportEnabled
              ? 'Messages to the team are paused right now.'
              : threaded
                ? null
                : 'Replies here are not set up yet. Start a new message to add more.'
          }
          composerHint={
            thread.status === 'closed'
              ? 'This conversation was closed. Writing again reopens it.'
              : 'The team usually replies within a day.'
          }
        />
      </div>
    );
  })();

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`rounded-full px-3.5 py-1.5 text-sm transition-colors ${
                filter === item.id ? 'bg-default/60 text-foreground' : 'text-muted hover:bg-default/30 hover:text-foreground'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        {settings.supportEnabled ? (
          <Button
            size="sm"
            variant="primary"
            onPress={() => {
              setSelected('new');
              onThreadChange?.(null);
            }}
          >
            New message
          </Button>
        ) : null}
      </div>

      <div className="grid min-h-[28rem] grid-cols-1 gap-4 md:grid-cols-[20rem_minmax(0,1fr)]">
        <ul className={`flex flex-col gap-1.5 ${selected ? 'hidden md:flex' : 'flex'}`}>
          {loaded && items.length === 0 ? (
            <li className="rounded-2xl bg-default/20 px-5 py-10 text-center text-sm text-muted">
              {filter === 'updates'
                ? 'No updates from QHRT yet.'
                : 'No messages yet. Write to the team any time and the conversation will live here.'}
            </li>
          ) : null}
          {items.map((item) => {
            const active = item.key === selected;
            const title = item.type === 'thread' ? threadTitle(item.thread) : item.note.title;
            const preview =
              item.type === 'thread'
                ? `${item.thread.lastAuthor === 'admin' ? 'QHRT team: ' : 'You: '}${item.thread.preview}`
                : item.note.body;
            return (
              <li key={item.key}>
                <button
                  type="button"
                  onClick={() => choose(item)}
                  className={`flex w-full items-start gap-3 rounded-xl px-3.5 py-3 text-left transition-colors ${
                    active ? 'bg-default/60' : 'hover:bg-default/30'
                  }`}
                >
                  <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-default/40 text-muted">
                    <HugeiconsIcon
                      icon={item.type === 'thread' ? Mail01Icon : Notification03Icon}
                      size={15}
                      strokeWidth={1.5}
                    />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex items-center justify-between gap-2">
                      <span className={`truncate text-sm ${item.unread ? 'font-semibold' : 'font-medium'}`}>
                        {title}
                      </span>
                      <span className="shrink-0 text-xs text-muted tabular-nums">{formatChatTime(item.at)}</span>
                    </span>
                    <span className="line-clamp-1 text-xs text-muted">{preview}</span>
                  </span>
                  {item.unread ? <span className="mt-2 size-2 shrink-0 rounded-full bg-brand" aria-label="Unread" /> : null}
                </button>
              </li>
            );
          })}
        </ul>

        <section
          className={`min-w-0 flex-col gap-4 rounded-2xl border border-border p-5 ${selected ? 'flex' : 'hidden md:flex'}`}
        >
          {selected ? (
            <button
              type="button"
              onClick={back}
              className="flex w-fit items-center gap-1 text-xs text-muted hover:text-foreground md:hidden"
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} size={14} strokeWidth={1.75} />
              Inbox
            </button>
          ) : null}
          {detail}
        </section>
      </div>
    </div>
  );
}
