'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@heroui/react';
import { formatChatTime, type SupportAuthor, type SupportEntry } from '@/lib/supportShared';

type Props = {
  entries: SupportEntry[];
  /** Whose messages sit on the right. */
  viewer: SupportAuthor;
  onSend?: (body: string) => Promise<void>;
  composerHint?: string;
  placeholder?: string;
  disabledReason?: string | null;
  maxHeightClass?: string;
  /** Extra controls under the composer. `insert` adds text to the draft. */
  composerTools?: (insert: (text: string) => void) => ReactNode;
};

export function ChatThread({
  entries,
  viewer,
  onSend,
  composerHint,
  placeholder = 'Write a message…',
  disabledReason,
  maxHeightClass = 'max-h-[22rem]',
  composerTools,
}: Props) {
  const [draft, setDraft] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [focusRequest, setFocusRequest] = useState(0);
  const insert = (text: string) => {
    setDraft((current) => (current.trim() ? `${current.trimEnd()}\n\n${text}` : text).slice(0, 2000));
    setFocusRequest((count) => count + 1);
  };

  useEffect(() => {
    if (focusRequest > 0) textareaRef.current?.focus();
  }, [focusRequest]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [entries.length]);

  const send = async () => {
    const body = draft.trim();
    if (!body || !onSend) return;
    setSending(true);
    setError(null);
    try {
      await onSend(body);
      setDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <div ref={scrollRef} className={`flex flex-col gap-2.5 overflow-y-auto pr-1 ${maxHeightClass}`}>
        {entries.map((entry, index) => {
          const mine = entry.author === viewer;
          const showName = index === 0 || entries[index - 1]?.author !== entry.author;
          return (
            <div key={entry.id} className={`flex flex-col gap-1 ${mine ? 'items-end' : 'items-start'}`}>
              {showName ? (
                <span className="px-1 text-xs text-muted">
                  {entry.author === 'admin' ? 'QHRT team' : viewer === 'admin' ? 'Member' : 'You'} ·{' '}
                  {formatChatTime(entry.createdAt)}
                </span>
              ) : null}
              <p
                className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-6 whitespace-pre-line ${
                  mine ? 'rounded-br-md bg-foreground text-background' : 'rounded-bl-md bg-default/45 text-foreground'
                }`}
              >
                {entry.body}
              </p>
            </div>
          );
        })}
      </div>

      {onSend ? (
        disabledReason ? (
          <p className="rounded-xl bg-default/25 px-3.5 py-2.5 text-xs text-muted">{disabledReason}</p>
        ) : (
          <form
            className="flex flex-col gap-1.5"
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={textareaRef}
                rows={2}
                value={draft}
                disabled={sending}
                maxLength={2000}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    void send();
                  }
                }}
                placeholder={placeholder}
                aria-label="Message"
                className="min-w-0 flex-1 resize-none rounded-xl bg-default/30 px-3.5 py-2.5 text-sm leading-6 outline-none placeholder:text-muted/70 focus:bg-default/45"
              />
              <Button
                type="submit"
                size="sm"
                variant="primary"
                isPending={sending}
                isDisabled={sending || !draft.trim()}
              >
                Send
              </Button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0">
                {error ? <span className="text-xs text-danger">{error}</span> : null}
                {composerHint && !error ? <span className="text-xs text-muted">{composerHint}</span> : null}
              </span>
              {composerTools ? composerTools(insert) : null}
            </div>
          </form>
        )
      ) : null}
    </div>
  );
}
