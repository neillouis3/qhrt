'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, Delete02Icon, PencilEdit02Icon, PlusSignIcon, TextIcon } from '@hugeicons/core-free-icons';
import type { SavedReply } from '@/lib/supportShared';

type Editing = { id: string | null; title: string; body: string };

/** Fills `{first_name}` and `{name}` for the member being answered. */
export function personalizeReply(body: string, memberName: string | null): string {
  const name = memberName?.trim() || '';
  const first = name.split(/\s+/)[0] || 'there';
  return body.replaceAll('{first_name}', first).replaceAll('{name}', name || 'there');
}

export function SavedRepliesMenu({
  memberName,
  onInsert,
}: {
  memberName: string | null;
  onInsert: (text: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [replies, setReplies] = useState<SavedReply[]>([]);
  const [available, setAvailable] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Editing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/support/saved-replies', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not load saved replies.');
      setReplies(Array.isArray(data.replies) ? data.replies : []);
      setAvailable(data.available !== false);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load saved replies.');
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!open || loaded) return;
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [open, loaded, load]);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) {
        setOpen(false);
        setEditing(null);
      }
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return replies;
    return replies.filter((reply) => `${reply.title} ${reply.body}`.toLowerCase().includes(needle));
  }, [query, replies]);

  const use = (reply: SavedReply) => {
    onInsert(personalizeReply(reply.body, memberName));
    setOpen(false);
    void fetch('/api/admin/support/saved-replies', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: reply.id, used: true }),
    });
  };

  const save = async () => {
    if (!editing) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/support/saved-replies', {
        method: editing.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editing),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not save.');
      setEditing(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (reply: SavedReply) => {
    if (!window.confirm(`Delete the saved reply "${reply.title}"?`)) return;
    const res = await fetch('/api/admin/support/saved-replies', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: reply.id }),
    });
    if (!res.ok) setError('Could not delete.');
    await load();
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs text-muted transition-colors hover:bg-default/40 hover:text-foreground"
        onClick={() => setOpen((value) => !value)}
      >
        <HugeiconsIcon icon={TextIcon} size={14} strokeWidth={1.75} />
        Saved replies
      </button>
      {open ? (
        <div className="absolute right-0 bottom-full z-50 mb-2 flex w-[22rem] flex-col gap-2 rounded-2xl bg-overlay p-3 shadow-lg ring-1 ring-foreground/10">
          {!available ? (
            <p className="px-1 py-2 text-xs text-muted">
              Run <code className="rounded bg-default/50 px-1">supabase/046_support_tools.sql</code> to save replies.
            </p>
          ) : editing ? (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                className="inline-flex items-center gap-1 self-start text-xs text-muted hover:text-foreground"
                onClick={() => setEditing(null)}
              >
                <HugeiconsIcon icon={ArrowLeft01Icon} size={14} strokeWidth={1.75} />
                Back
              </button>
              <input
                value={editing.title}
                maxLength={80}
                placeholder="Name, e.g. Refund policy"
                onChange={(event) => setEditing({ ...editing, title: event.target.value })}
                className="h-9 rounded-xl bg-default/30 px-3 text-sm outline-none focus:bg-default/45"
              />
              <textarea
                value={editing.body}
                rows={6}
                maxLength={2000}
                placeholder="Hi {first_name}, …"
                onChange={(event) => setEditing({ ...editing, body: event.target.value })}
                className="resize-none rounded-xl bg-default/30 px-3 py-2 text-sm leading-6 outline-none focus:bg-default/45"
              />
              <p className="text-xs text-muted">
                {'{first_name}'} and {'{name}'} fill in with the member’s name.
              </p>
              {error ? <p className="text-xs text-danger">{error}</p> : null}
              <div className="flex justify-end">
                <Button
                  size="sm"
                  variant="primary"
                  isPending={saving}
                  isDisabled={saving || !editing.title.trim() || !editing.body.trim()}
                  onPress={() => void save()}
                >
                  Save reply
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <input
                  value={query}
                  placeholder="Search saved replies"
                  onChange={(event) => setQuery(event.target.value)}
                  className="h-9 min-w-0 flex-1 rounded-xl bg-default/30 px-3 text-sm outline-none focus:bg-default/45"
                />
                <button
                  type="button"
                  aria-label="New saved reply"
                  className="grid size-9 shrink-0 place-items-center rounded-xl bg-default/30 hover:bg-default/50"
                  onClick={() => setEditing({ id: null, title: '', body: '' })}
                >
                  <HugeiconsIcon icon={PlusSignIcon} size={16} strokeWidth={1.75} />
                </button>
              </div>
              {error ? <p className="px-1 text-xs text-danger">{error}</p> : null}
              <ul className="flex max-h-72 flex-col gap-0.5 overflow-y-auto">
                {!loaded ? <li className="px-2 py-3 text-xs text-muted">Loading…</li> : null}
                {loaded && visible.length === 0 ? (
                  <li className="px-2 py-3 text-xs text-muted">
                    {replies.length === 0
                      ? 'No saved replies yet. Add the answers you give most often.'
                      : 'Nothing matches.'}
                  </li>
                ) : null}
                {visible.map((reply) => (
                  <li key={reply.id} className="group flex items-start gap-1 rounded-xl hover:bg-default/30">
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 flex-col items-start gap-0.5 px-2.5 py-2 text-left"
                      onClick={() => use(reply)}
                    >
                      <span className="truncate text-sm">{reply.title}</span>
                      <span className="line-clamp-2 text-xs text-muted">{reply.body}</span>
                    </button>
                    <span className="flex shrink-0 gap-0.5 py-1.5 pr-1.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                      <button
                        type="button"
                        aria-label={`Edit ${reply.title}`}
                        className="grid size-7 place-items-center rounded-lg text-muted hover:bg-default/50 hover:text-foreground"
                        onClick={() => setEditing({ id: reply.id, title: reply.title, body: reply.body })}
                      >
                        <HugeiconsIcon icon={PencilEdit02Icon} size={14} strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${reply.title}`}
                        className="grid size-7 place-items-center rounded-lg text-muted hover:bg-default/50 hover:text-danger"
                        onClick={() => void remove(reply)}
                      >
                        <HugeiconsIcon icon={Delete02Icon} size={14} strokeWidth={1.75} />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
