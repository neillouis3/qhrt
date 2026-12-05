'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button, Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { ChatThread } from '@/components/support/ChatThread';
import { useSupportThreads } from '@/hooks/useSupportThreads';
import { formatChatTime, threadTitle } from '@/lib/supportShared';

/** "Ask a person": start a conversation with the team, or carry one on. */
export default function AskSupportForm({
  compact = false,
  onNavigate,
}: {
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const { threads, threaded, loaded, start, reply, open } = useSupportThreads();
  const [view, setView] = useState<'list' | 'new' | string>('list');
  const active = threads.find((thread) => thread.id === view) ?? null;
  const showNew = view === 'new' || (loaded && threads.length === 0);

  const openThread = (id: string) => {
    setView(id);
    void open(id);
  };

  if (active) {
    return (
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={() => setView('list')}
          className="flex w-fit items-center gap-1 text-xs text-muted hover:text-foreground"
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} size={14} strokeWidth={1.75} />
          All conversations
        </button>
        <ChatThread
          entries={active.entries}
          viewer="member"
          maxHeightClass={compact ? 'max-h-[18rem]' : 'max-h-[26rem]'}
          onSend={(body) => reply(active.id, body)}
          disabledReason={
            threaded ? null : 'Replies here are not set up yet. Start a new conversation to add more.'
          }
          composerHint={
            active.status === 'closed'
              ? 'This conversation was closed. Writing again reopens it.'
              : 'The team usually replies within a day. You will get a notification.'
          }
        />
      </div>
    );
  }

  if (showNew) {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            {compact ? null : (
              <Typography type="body" className="font-medium">
                Ask a person
              </Typography>
            )}
            <Typography type="body-sm" color="muted">
              Send a note to the QHRT team. A real person reads every message and replies here and in your Inbox.
            </Typography>
          </div>
          {threads.length > 0 ? (
            <Button size="sm" variant="ghost" onPress={() => setView('list')}>
              Cancel
            </Button>
          ) : null}
        </div>
        <ChatThread
          entries={[]}
          viewer="member"
          placeholder="Ask about a chapter, an exercise, or your account…"
          composerHint="Usually replies within a day."
          onSend={async (body) => {
            const thread = await start(body, pathname);
            setView(thread.id);
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <Typography type="body-sm" color="muted">
          Your conversations with the QHRT team
        </Typography>
        <Button size="sm" variant="primary" onPress={() => setView('new')}>
          New message
        </Button>
      </div>
      <ul className="flex flex-col gap-1.5">
        {threads.slice(0, compact ? 4 : 8).map((thread) => (
          <li key={thread.id}>
            <button
              type="button"
              onClick={() => openThread(thread.id)}
              className="flex w-full items-center gap-3 rounded-xl bg-default/25 px-3.5 py-2.5 text-left transition-colors hover:bg-default/45"
            >
              <span
                className={`size-2 shrink-0 rounded-full ${thread.unreadForMember ? 'bg-brand' : 'bg-transparent'}`}
                aria-hidden
              />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-center justify-between gap-2">
                  <span className={`truncate text-sm ${thread.unreadForMember ? 'font-semibold' : 'font-medium'}`}>
                    {threadTitle(thread)}
                  </span>
                  <span className="shrink-0 text-[11px] text-muted tabular-nums">
                    {formatChatTime(thread.lastActivityAt)}
                  </span>
                </span>
                <span className="truncate text-xs text-muted">
                  {thread.lastAuthor === 'admin' ? 'QHRT team: ' : 'You: '}
                  {thread.preview}
                </span>
              </span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={1.75} className="shrink-0 text-muted" />
            </button>
          </li>
        ))}
      </ul>
      <Link href="/profile?tab=inbox" onClick={onNavigate} className="w-fit text-xs text-muted hover:text-foreground">
        Open Inbox
      </Link>
    </div>
  );
}
