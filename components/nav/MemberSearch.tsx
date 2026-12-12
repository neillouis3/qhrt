'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Input, Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  BookOpen01Icon,
  Cancel01Icon,
  Leaf01Icon,
  Note04Icon,
  Search01Icon,
} from '@hugeicons/core-free-icons';
import Modal from '@/components/ui/Modal';
import type {
  SearchJournalHit,
  SearchLessonHit,
  SearchPracticeHit,
} from '@/app/api/user/search/route';

type SearchResults = {
  lessons: SearchLessonHit[];
  journal: SearchJournalHit[];
  practices: SearchPracticeHit[];
};

const EMPTY: SearchResults = { lessons: [], journal: [], practices: [] };

function shortDate(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  if (!y || !m || !d) return key;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function MemberSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResults>(EMPTY);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((current) => !current);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!open || trimmed.length < 2) {
      setResults(EMPTY);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    const timer = window.setTimeout(() => {
      void fetch(`/api/user/search?q=${encodeURIComponent(trimmed)}`, {
        signal: controller.signal,
        cache: 'no-store',
      })
        .then(async (res) => {
          if (!res.ok) return EMPTY;
          const data = await res.json().catch(() => EMPTY);
          return {
            lessons: Array.isArray(data.lessons) ? data.lessons : [],
            journal: Array.isArray(data.journal) ? data.journal : [],
            practices: Array.isArray(data.practices) ? data.practices : [],
          };
        })
        .then((data) => {
          if (!controller.signal.aborted) setResults(data);
        })
        .catch(() => undefined)
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  const go = (href: string) => {
    setOpen(false);
    setQuery('');
    router.push(href);
  };

  const trimmed = query.trim();
  const total = results.lessons.length + results.journal.length + results.practices.length;

  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        aria-label="Search lessons and journal"
        onPress={() => setOpen(true)}
        className="gap-1.5 text-muted hover:text-foreground"
      >
        <HugeiconsIcon icon={Search01Icon} size={16} strokeWidth={1.5} />
        <span className="hidden sm:inline">Search</span>
        <kbd className="hidden rounded bg-default/50 px-1.5 py-0.5 text-[10px] text-muted md:inline">
          ⌘K
        </kbd>
      </Button>

      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Search lessons and journal"
        size="md"
      >
        <div className="flex flex-col gap-5">
          <div className="relative">
            <HugeiconsIcon
              icon={Search01Icon}
              size={16}
              strokeWidth={1.5}
              className="pointer-events-none absolute start-3 top-1/2 z-10 -translate-y-1/2 text-muted"
            />
            <Input
              ref={inputRef}
              aria-label="Search lessons, journal notes, and practices"
              fullWidth
              placeholder="Search lessons, journal notes, #themes, or practices…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="ps-9 pe-9"
            />
            {query ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery('')}
                className="absolute end-2 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-muted/10"
              >
                <HugeiconsIcon icon={Cancel01Icon} size={12} strokeWidth={2} />
              </button>
            ) : null}
          </div>

          {trimmed.length < 2 ? (
            <Typography type="body-xs" color="muted">
              Type at least 2 characters to search across your modules, chapters, journal notes, and practices.
            </Typography>
          ) : loading ? (
            <Typography type="body-sm" color="muted">
              Searching…
            </Typography>
          ) : total === 0 ? (
            <Typography type="body-sm" color="muted">
              Nothing matches “{trimmed}”.
            </Typography>
          ) : (
            <div className="flex max-h-96 flex-col gap-5 overflow-y-auto pr-1">
              {results.lessons.length > 0 ? (
                <section className="flex flex-col gap-1.5">
                  <Typography type="body-xs" color="muted">
                    Lessons &amp; modules
                  </Typography>
                  <ul className="-mx-2 flex flex-col gap-0.5">
                    {results.lessons.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => go(item.href)}
                          className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-start transition-colors hover:bg-default/40"
                        >
                          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-default/40 text-muted">
                            <HugeiconsIcon icon={BookOpen01Icon} size={15} strokeWidth={1.5} />
                          </span>
                          <span className="flex min-w-0 flex-1 flex-col">
                            <span className="truncate text-sm">{item.title}</span>
                            <span className="truncate text-xs text-muted">{item.subtitle}</span>
                          </span>
                          {item.completed ? (
                            <span className="shrink-0 text-xs text-brand">Done</span>
                          ) : null}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {results.journal.length > 0 ? (
                <section className="flex flex-col gap-1.5">
                  <Typography type="body-xs" color="muted">
                    Journal
                  </Typography>
                  <ul className="-mx-2 flex flex-col gap-0.5">
                    {results.journal.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => go(item.href)}
                          className="flex w-full items-start gap-3 rounded-xl px-2.5 py-2 text-start transition-colors hover:bg-default/40"
                        >
                          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-default/40 text-muted">
                            <HugeiconsIcon icon={Note04Icon} size={15} strokeWidth={1.5} />
                          </span>
                          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span className="flex items-baseline justify-between gap-2">
                              <span className="truncate text-sm font-medium">
                                {item.title ?? shortDate(item.date)}
                              </span>
                              <span className="shrink-0 text-xs text-muted tabular-nums">
                                {shortDate(item.date)}
                              </span>
                            </span>
                            <span className="line-clamp-2 text-xs leading-5 text-muted">
                              {item.snippet}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {results.practices.length > 0 ? (
                <section className="flex flex-col gap-1.5">
                  <Typography type="body-xs" color="muted">
                    Practices
                  </Typography>
                  <ul className="-mx-2 flex flex-col gap-0.5">
                    {results.practices.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => go(item.href)}
                          className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-start transition-colors hover:bg-default/40"
                        >
                          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-default/40 text-muted">
                            <HugeiconsIcon icon={Leaf01Icon} size={15} strokeWidth={1.5} />
                          </span>
                          <span className="flex min-w-0 flex-1 flex-col">
                            <span className="truncate text-sm">{item.title}</span>
                            <span className="truncate text-xs text-muted">{item.cue}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
