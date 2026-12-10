'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Dropdown, Input, Typography, buttonVariants } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDown01Icon, Cancel01Icon, Search01Icon } from '@hugeicons/core-free-icons';
import AppCard from '@/components/ui/AppCard';
import CoverWash from '@/components/ui/CoverWash';
import ViewSwitch, { type ViewMode } from '@/components/ui/ViewSwitch';
import UserPageShell from '@/components/layout/UserPageShell';
import { useSession } from '@/hooks/useSession';
import {
  PRACTICE_CATALOG,
  PRACTICE_NEEDS,
  lastSevenDays,
  parsePracticeDays,
  practiceById,
  readLastPracticeId,
  readPracticeDaysRaw,
  rememberPractice,
  suggestedPracticeId,
  type PracticeItem,
} from '@/lib/practices';
import { practiceTimeFromUser } from '@/lib/userSettings';

const FILTERS = [
  { id: 'all', label: 'All practices' },
  ...PRACTICE_NEEDS.map((need) => ({ id: need.id, label: need.title })),
] as const;

const SORTS = [
  { id: 'recommended', label: 'Recommended' },
  { id: 'title', label: 'A to Z' },
] as const;

type Filter = (typeof FILTERS)[number]['id'];
type Sort = (typeof SORTS)[number]['id'];

function subscribe() {
  return () => {};
}

function minutesLabel(minutes: number) {
  return minutes === 1 ? '1 min' : `${minutes} min`;
}

function matchesFilter(practice: PracticeItem, filter: Filter) {
  if (filter === 'all') return true;
  return practice.need === filter;
}

const VIEW_KEY = 'qhrt.lessons.view';

function readView(): ViewMode {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'cards';
  } catch {
    return 'cards';
  }
}

function PracticeRow({ practice, recommended = false }: { practice: PracticeItem; recommended?: boolean }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl bg-default/30 p-3 pe-4">
      <span className="relative size-14 shrink-0 overflow-hidden rounded-xl [&>div]:h-full">
        <CoverWash seed={practice.id} band />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[15px] font-medium tracking-tight">{practice.title}</span>
          {recommended ? (
            <span className="shrink-0 rounded-full bg-brand/10 px-2 py-0.5 text-xs text-brand">Recommended</span>
          ) : null}
        </div>
        <span className="line-clamp-1 text-sm text-muted">{practice.cue}</span>
      </div>
      <span className="hidden w-16 shrink-0 text-xs tabular-nums text-muted sm:block">
        {minutesLabel(practice.minutes)}
      </span>
      <Link
        href={practice.href}
        onClick={() => rememberPractice(practice.id)}
        className={`${buttonVariants({ size: 'sm', variant: 'primary' })} shrink-0`}
      >
        Start
      </Link>
    </div>
  );
}

function PracticeCard({ practice, recommended = false }: { practice: PracticeItem; recommended?: boolean }) {
  return (
    <AppCard className="flex h-full flex-col overflow-hidden p-0">
      <CoverWash seed={practice.id} band />
      <div className="flex flex-1 flex-col gap-3 p-4">
        {recommended ? (
          <span className="w-fit rounded-full bg-brand/10 px-2.5 py-1 text-xs text-brand">Recommended</span>
        ) : null}
        <Typography type="body" className="font-medium tracking-tight">
          {practice.title}
        </Typography>
        <Typography type="body-sm" color="muted" className="line-clamp-3">
          {practice.cue}
        </Typography>
        <div className="mt-auto flex items-center justify-between gap-3 pt-1">
          <Typography type="body-xs" color="muted">
            {minutesLabel(practice.minutes)}
          </Typography>
          <Link
              href={practice.href}
              onClick={() => rememberPractice(practice.id)}
              className={buttonVariants({ size: 'sm', variant: 'primary' })}
            >
              Start
            </Link>
        </div>
      </div>
    </AppCard>
  );
}

export default function PracticePage() {
  const { session } = useSession();
  const hour = useSyncExternalStore(subscribe, () => new Date().getHours(), () => null);
  const lastId = useSyncExternalStore(subscribe, readLastPracticeId, () => null);
  const daysRaw = useSyncExternalStore(subscribe, readPracticeDaysRaw, () => '');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('recommended');
  const [view, setView] = useState<ViewMode>('cards');

  useEffect(() => {
    setView(readView());
  }, []);

  const practiceTime = practiceTimeFromUser(session?.user) || null;
  const suggested = practiceById(suggestedPracticeId(practiceTime, hour)) ?? PRACTICE_CATALOG[1];
  const days = parsePracticeDays(daysRaw);
  const weekCount = lastSevenDays().filter((day) => days.includes(day)).length;

  const counts = useMemo(
    () =>
      new Map(
        FILTERS.map((item) => [
          item.id,
          PRACTICE_CATALOG.filter((practice) => matchesFilter(practice, item.id)).length,
        ])
      ),
    []
  );

  const trimmed = query.trim().toLowerCase();
  const results = useMemo(() => {
    const list = PRACTICE_CATALOG.filter((practice) => {
      if (!matchesFilter(practice, filter)) return false;
      if (!trimmed) return true;
      const need = PRACTICE_NEEDS.find((item) => item.id === practice.need);
      return [practice.title, practice.cue, need?.title ?? ''].join(' ').toLowerCase().includes(trimmed);
    });
    const order = new Map(PRACTICE_CATALOG.map((practice, index) => [practice.id, index]));
    return [...list].sort((a, b) => {
      if (sort === 'title') return a.title.localeCompare(b.title);
      return (
        Number(b.id === suggested.id) - Number(a.id === suggested.id) ||
        Number(b.id === lastId) - Number(a.id === lastId) ||
        (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)
      );
    });
  }, [filter, lastId, sort, suggested.id, trimmed]);

  const sortLabel = SORTS.find((item) => item.id === sort)?.label ?? 'Recommended';
  const filterLabel = FILTERS.find((item) => item.id === filter)?.label ?? 'All practices';
  const weekLine =
    weekCount === 0
      ? 'None in the last 7 days'
      : weekCount === 1
        ? '1 day in the last 7'
        : `${weekCount} days in the last 7`;

  return (
    <UserPageShell wide="75">
      <div className="flex flex-col gap-8">
        <div className="relative w-full md:w-80">
          <HugeiconsIcon
            icon={Search01Icon}
            size={16}
            strokeWidth={1.5}
            className="pointer-events-none absolute start-3 top-1/2 z-10 -translate-y-1/2 text-muted"
          />
          <Input
            aria-label="Search practices"
            fullWidth
            placeholder="Search practices"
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

        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12">
          <aside className="flex flex-col gap-8 lg:sticky lg:top-6">
            <section className="flex flex-col gap-2">
              <div className="flex flex-col">
                {FILTERS.map((item) => {
                  const selected = filter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setFilter(item.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-start text-sm transition-colors ${
                        selected ? 'bg-default/50 text-foreground' : 'text-muted hover:bg-default/30 hover:text-foreground'
                      }`}
                    >
                      {item.label}
                      <span className="text-xs tabular-nums opacity-70">{counts.get(item.id) ?? 0}</span>
                    </button>
                  );
                })}
              </div>
            </section>
            <section className="flex flex-col gap-2 px-3">
              <p className="text-sm font-medium">Sort by</p>
              <Dropdown>
                <Dropdown.Trigger
                  className={`${buttonVariants({ size: 'sm', variant: 'outline' })} inline-flex w-full flex-row items-center justify-between gap-1 whitespace-nowrap data-[pressed=true]:transform-none! active:transform-none!`}
                >
                  <span>{sortLabel}</span>
                  <HugeiconsIcon icon={ArrowDown01Icon} size={14} strokeWidth={1.75} className="shrink-0" />
                </Dropdown.Trigger>
                <Dropdown.Popover placement="bottom start" className="min-w-44">
                  <Dropdown.Menu aria-label="Sort practices" onAction={(key) => setSort(String(key) as Sort)}>
                    {SORTS.map((item) => (
                      <Dropdown.Item
                        key={item.id}
                        id={item.id}
                        textValue={item.label}
                        className={sort === item.id ? 'bg-default/50' : undefined}
                      >
                        <span className="text-sm">{item.label}</span>
                      </Dropdown.Item>
                    ))}
                  </Dropdown.Menu>
                </Dropdown.Popover>
              </Dropdown>
            </section>
            <div className="flex flex-col gap-2 px-3 text-sm">
              <p className="text-muted">{weekLine}</p>
              <Link href="/journal" className="w-fit text-brand hover:opacity-70">
                Write in your journal
              </Link>
            </div>
          </aside>

          <section className="flex min-w-0 flex-col gap-5">
            <div className="flex items-baseline justify-between gap-4">
              <Typography type="h5" weight="normal">
                {filterLabel}
              </Typography>
              <div className="flex items-center gap-4">
                <span className="text-sm text-muted tabular-nums">
                  {results.length} {results.length === 1 ? 'practice' : 'practices'}
                </span>
                <ViewSwitch
                  value={view}
                  onChange={(next) => {
                    setView(next);
                    try {
                      localStorage.setItem(VIEW_KEY, next);
                    } catch {
                      // Private mode or quota; the choice just isn't kept.
                    }
                  }}
                />
              </div>
            </div>
            {results.length > 0 ? (
              view === 'list' ? (
                <div className="flex flex-col gap-2">
                  {results.map((practice) => (
                    <PracticeRow
                      key={practice.id}
                      practice={practice}
                      recommended={practice.id === suggested.id}
                    />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {results.map((practice) => (
                    <PracticeCard
                      key={practice.id}
                      practice={practice}
                      recommended={practice.id === suggested.id}
                    />
                  ))}
                </div>
              )
            ) : (
              <div className="flex flex-col items-start gap-3 py-10">
                <Typography type="body-sm" color="muted">
                  {trimmed ? `Nothing matches “${query.trim()}”.` : 'No practices here yet.'}
                </Typography>
                {trimmed || filter !== 'all' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setFilter('all');
                    }}
                    className="text-sm text-brand hover:opacity-70"
                  >
                    Show all practices
                  </button>
                ) : null}
              </div>
            )}
          </section>
        </div>
      </div>
    </UserPageShell>
  );
}
