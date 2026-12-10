'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Dropdown, Input, Typography, buttonVariants } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowDown01Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Search01Icon,
  SquareLock02Icon,
} from '@hugeicons/core-free-icons';
import { usePricingModal } from '@/components/billing/PricingModal';
import AppCard from '@/components/ui/AppCard';
import ViewSwitch, { type ViewMode } from '@/components/ui/ViewSwitch';
import CoverWash from '@/components/ui/CoverWash';
import { AssessmentGridSkeleton } from '@/components/layout/PageSkeleton';
import UserPageShell from '@/components/layout/UserPageShell';
import { useSession } from '@/hooks/useSession';
import { lessonsOfferPath, offerKeyForModule } from '@/lib/billing/catalog';
import type { LearningModule } from '@/lib/modules';

const DEMO_LOCKED_MODULES: LearningModule[] = [
  {
    id: 'demo-locked-relationships',
    slug: 'relationships',
    title: 'Relationships',
    description: 'Connection, conflict, and repair in ordinary days.',
    displayOrder: 90,
    isActive: true,
    publishAt: null,
    updatedAt: null,
    lessons: [],
    badge: { preset: 'star', imageUrl: null, updatedAt: null },
    access: 'locked',
  },
  {
    id: 'demo-locked-focus',
    slug: 'focus',
    title: 'Focus',
    description: 'Attention, distraction, and coming back to what you meant to do.',
    displayOrder: 91,
    isActive: true,
    publishAt: null,
    updatedAt: null,
    lessons: [],
    badge: { preset: 'star', imageUrl: null, updatedAt: null },
    access: 'locked',
  },
  {
    id: 'demo-locked-grief',
    slug: 'grief',
    title: 'Grief',
    description: 'Loss that stays nearby, and what you still carry.',
    displayOrder: 92,
    isActive: true,
    publishAt: null,
    updatedAt: null,
    lessons: [],
    badge: { preset: 'star', imageUrl: null, updatedAt: null },
    access: 'locked',
  },
];

const SCOPES = [
  { id: 'available', label: 'Available to you' },
  { id: 'everything', label: 'All modules' },
  { id: 'locked', label: 'More to explore' },
] as const;

const STATUSES = [
  { id: 'progress', label: 'Show in progress' },
  { id: 'done', label: 'Show completed' },
] as const;

const SORTS = [
  { id: 'recommended', label: 'Recommended' },
  { id: 'title', label: 'A to Z' },
] as const;

type Scope = (typeof SCOPES)[number]['id'];
type Status = (typeof STATUSES)[number]['id'];
type Sort = (typeof SORTS)[number]['id'];

const VIEW_KEY = 'qhrt.lessons.view';

function readView(): ViewMode {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'cards';
  } catch {
    return 'cards';
  }
}

function lessonLabel(module: LearningModule) {
  const count = module.lessons.length;
  if (count <= 0) return 'No chapters yet';
  const done = module.lessons.filter((lesson) => lesson.completedAt).length;
  return `${done} of ${count} chapters`;
}

function progressOf(module: LearningModule) {
  if (module.lessons.length === 0) return 0;
  return module.lessons.filter((lesson) => lesson.completedAt).length / module.lessons.length;
}

function matchesScope(module: LearningModule, scope: Scope) {
  if (scope === 'everything') return true;
  if (scope === 'locked') return module.access === 'locked';
  return module.access !== 'locked';
}

function matchesStatus(module: LearningModule, status: Status) {
  const progress = progressOf(module);
  if (status === 'progress') {
    return module.access !== 'locked' && module.lessons.length > 0 && progress > 0 && progress < 1;
  }
  return module.lessons.length > 0 && progress === 1;
}

function LessonCard({ module, recommended = false }: { module: LearningModule; recommended?: boolean }) {
  const locked = module.access === 'locked';
  const href = locked ? lessonsOfferPath(offerKeyForModule(module.slug)) : `/modules/${module.slug}`;

  return (
    <AppCard
      className={`flex h-full flex-col overflow-hidden p-0 ${
        locked ? 'bg-default/15 ring-1 ring-foreground/8' : ''
      }`}
    >
      <div className={locked ? 'grayscale opacity-45' : ''}>
        <CoverWash seed={module.slug} band />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        {recommended ? (
          <span className="w-fit rounded-full bg-brand/10 px-2.5 py-1 text-xs text-brand">
            Recommended
          </span>
        ) : null}
        <Typography
          type="body"
          className={`font-medium tracking-tight ${locked ? 'text-muted' : ''}`}
        >
          {module.title}
        </Typography>
        {module.description ? (
          <Typography
            type="body-sm"
            color="muted"
            className={`line-clamp-3 ${locked ? 'opacity-65' : ''}`}
          >
            {module.description}
          </Typography>
        ) : null}
        <div className="mt-auto flex items-center justify-between gap-3 pt-1">
          {locked ? (
            <span className="flex items-center gap-1.5 text-xs text-muted">
              <HugeiconsIcon icon={SquareLock02Icon} size={14} strokeWidth={1.75} />
              Locked
            </span>
          ) : (
            <Typography type="body-xs" color="muted">
              {lessonLabel(module)}
            </Typography>
          )}
          <Link
            href={href}
            className={`${buttonVariants({ size: 'sm', variant: locked ? 'outline' : 'primary' })} ${
              locked ? 'opacity-70' : ''
            }`}
            aria-label={locked ? `${module.title} is not open yet. Continue to open it.` : undefined}
          >
            {locked ? 'Continue' : 'Open'}
          </Link>
        </div>
      </div>
    </AppCard>
  );
}

function LessonRow({ module, recommended = false }: { module: LearningModule; recommended?: boolean }) {
  const locked = module.access === 'locked';
  const href = locked ? lessonsOfferPath(offerKeyForModule(module.slug)) : `/modules/${module.slug}`;

  const progress = progressOf(module);
  const finished = !locked && module.lessons.length > 0 && progress >= 1;

  return (
    <div className="flex items-center gap-4 rounded-2xl bg-default/30 p-3 pe-4">
      <span
        className={`relative size-14 shrink-0 overflow-hidden rounded-xl [&>div]:h-full ${locked ? 'opacity-60' : ''}`}
      >
        <CoverWash seed={module.slug} band />
        {locked ? (
          <span className="absolute inset-0 grid place-items-center text-foreground/70">
            <HugeiconsIcon icon={SquareLock02Icon} size={18} strokeWidth={1.75} />
          </span>
        ) : null}
      </span>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`truncate text-[15px] font-medium tracking-tight ${locked ? 'text-muted' : ''}`}>
            {module.title}
          </span>
          {recommended ? (
            <span className="shrink-0 rounded-full bg-brand/10 px-2 py-0.5 text-xs text-brand">Recommended</span>
          ) : null}
        </div>
        {module.description ? (
          <span className="line-clamp-1 text-sm text-muted">{module.description}</span>
        ) : null}
      </div>

      <div className="hidden w-28 shrink-0 flex-col gap-1.5 sm:flex">
        {locked ? (
          <span className="text-xs text-muted">Locked</span>
        ) : finished ? (
          <span className="flex items-center gap-1 text-xs text-brand">
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} strokeWidth={1.75} />
            Completed
          </span>
        ) : (
          <>
            <span className="text-xs tabular-nums text-muted">{lessonLabel(module)}</span>
            <span className="h-1 overflow-hidden rounded-full bg-foreground/10">
              <span className="block h-full rounded-full bg-brand" style={{ width: `${progress * 100}%` }} />
            </span>
          </>
        )}
      </div>

      <Link
        href={href}
        className={`${buttonVariants({ size: 'sm', variant: locked ? 'outline' : 'primary' })} shrink-0 ${
          locked ? 'opacity-70' : ''
        }`}
        aria-label={locked ? `${module.title} is not open yet. Continue to open it.` : undefined}
      >
        {locked ? 'Continue' : 'Open'}
      </Link>
    </div>
  );
}

export default function AssessmentsPage() {
  const searchParams = useSearchParams();
  const openPricing = usePricingModal();
  const { session, loading: sessionLoading } = useSession();
  const [modules, setModules] = useState<LearningModule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<Scope>(() => (searchParams.get('view') === 'more' ? 'locked' : 'available'));
  const [statuses, setStatuses] = useState<Status[]>(['progress', 'done']);
  const [sort, setSort] = useState<Sort>('recommended');
  const [view, setView] = useState<ViewMode>('cards');

  useEffect(() => {
    setView(readView());
  }, []);

  const userId = session?.user.id;

  useEffect(() => {
    if (sessionLoading) return;
    if (!userId) return;

    const controller = new AbortController();

    (async () => {
      try {
        const res = await fetch('/api/modules', { signal: controller.signal });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(typeof data.error === 'string' ? data.error : 'Could not load modules.');
        }
        setModules(data.modules ?? []);
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
        console.error('[Modules] Failed to fetch modules:', err);
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [userId, sessionLoading]);

  const catalog = useMemo(() => {
    const slugs = new Set(modules.map((module) => module.slug));
    return [...modules, ...DEMO_LOCKED_MODULES.filter((module) => !slugs.has(module.slug))];
  }, [modules]);
  const listed = useMemo(
    () => catalog.filter((module) => matchesScope(module, scope)),
    [catalog, scope]
  );
  const recommended =
    listed.find(
      (module) =>
        module.slug !== 'qhrt-foundation' &&
        module.access === 'open' &&
        module.lessons.some((lesson) => !lesson.completedAt)
    ) ??
    listed.find((module) => module.slug === 'sleep') ??
    listed.find((module) => module.slug !== 'qhrt-foundation') ??
    listed[0];
  const recommendedId = recommended?.id;

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of SCOPES) {
      map.set(item.id, catalog.filter((module) => matchesScope(module, item.id)).length);
    }
    for (const item of STATUSES) {
      map.set(item.id, listed.filter((module) => matchesStatus(module, item.id)).length);
    }
    return map;
  }, [catalog, listed]);

  const trimmed = query.trim().toLowerCase();
  const upNext = useMemo(() => {
    const open = modules
      .filter((module) => module.access !== 'locked' && module.lessons.length > 0)
      .map((module) => {
        const done = module.lessons.filter((lesson) => lesson.completedAt).length;
        const total = module.lessons.length;
        const lesson = module.lessons
          .slice()
          .sort((a, b) => a.position - b.position)
          .find((item) => !item.completedAt);
        return { module, done, total, lesson };
      })
      .filter((item): item is { module: LearningModule; done: number; total: number; lesson: LearningModule['lessons'][number] } =>
        Boolean(item.lesson) && item.done < item.total
      )
      .sort((a, b) => Number(b.done > 0) - Number(a.done > 0) || a.module.displayOrder - b.module.displayOrder);
    return open[0] ?? null;
  }, [modules]);
  const results = useMemo(() => {
    const list = listed.filter((module) => {
      if (matchesStatus(module, 'progress') && !statuses.includes('progress')) return false;
      if (matchesStatus(module, 'done') && !statuses.includes('done')) return false;
      if (!trimmed) return true;
      const haystack = [module.title, module.description ?? '', ...module.lessons.map((lesson) => lesson.title)]
        .join(' ')
        .toLowerCase();
      return haystack.includes(trimmed);
    });
    const order = new Map(listed.map((module, index) => [module.id, index]));
    const byRecommended = (a: LearningModule, b: LearningModule) =>
      Number(b.id === recommendedId) - Number(a.id === recommendedId) ||
      Number(a.access === 'locked') - Number(b.access === 'locked') ||
      (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0);
    return [...list].sort((a, b) => {
      if (sort === 'title') return a.title.localeCompare(b.title);
      return byRecommended(a, b);
    });
  }, [listed, recommendedId, sort, statuses, trimmed]);

  if (sessionLoading || (session && loading)) {
    return <AssessmentGridSkeleton />;
  }

  const sortLabel = SORTS.find((item) => item.id === sort)?.label ?? 'Recommended';
  const filterLabel = SCOPES.find((item) => item.id === scope)?.label ?? 'Available to you';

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
            aria-label="Search modules"
            fullWidth
            placeholder="Search modules and chapters"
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

        {error ? (
          <Typography type="body-sm" className="text-danger">
            {error}
          </Typography>
        ) : null}

        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12">
          <aside className="flex flex-col gap-8 lg:sticky lg:top-6">
            <section className="flex flex-col gap-2">
              <div className="flex flex-col">
                {SCOPES.map((item) => {
                  const selected = scope === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setScope(item.id)}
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
            <section className="flex flex-col">
              {STATUSES.map((item) => {
                const checked = statuses.includes(item.id);
                return (
                  <label
                    key={item.id}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm"
                  >
                    <span className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setStatuses((current) =>
                            current.includes(item.id) ? current.filter((status) => status !== item.id) : [...current, item.id]
                          )
                        }
                        className="size-4 rounded border-foreground/20 accent-(--brand)"
                      />
                      {item.label}
                    </span>
                    <span className="text-xs tabular-nums text-muted">{counts.get(item.id) ?? 0}</span>
                  </label>
                );
              })}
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
                  <Dropdown.Menu aria-label="Sort modules" onAction={(key) => setSort(String(key) as Sort)}>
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
              <button type="button" onClick={() => openPricing?.()} className="w-fit text-start text-brand hover:opacity-70">
                Unlock modules here
              </button>
              <Link href="/contact" className="w-fit text-muted hover:text-foreground">
                Contact us
              </Link>
            </div>
          </aside>

          <section className="flex min-w-0 flex-col gap-5">
            {upNext && !trimmed ? (
              <Link
                href={upNext.lesson.href}
                className="group flex flex-col gap-3 rounded-2xl bg-default/30 p-4 transition-colors hover:bg-default/50 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="text-sm text-muted">
                    {upNext.done > 0
                      ? `Up next in ${upNext.module.title}`
                      : `Recommended start · ${upNext.module.title}`}
                  </span>
                  <span className="text-base font-medium">
                    {`Chapter ${upNext.lesson.position}: ${upNext.lesson.title}`}
                  </span>
                  <span className="text-sm text-muted">
                    {upNext.done > 0
                      ? `You finished ${upNext.done} of ${upNext.total} chapters (${Math.round((upNext.done / upNext.total) * 100)}%).`
                      : `First of ${upNext.total} ${upNext.total === 1 ? 'chapter' : 'chapters'} in this module.`}
                  </span>
                  <span className="mt-0.5 flex max-w-xs items-center gap-2">
                    <span className="h-1 flex-1 overflow-hidden rounded-full bg-foreground/10">
                      <span
                        className="block h-full rounded-full bg-brand"
                        style={{ width: `${Math.round((upNext.done / upNext.total) * 100)}%` }}
                      />
                    </span>
                    <span className="shrink-0 text-xs text-muted tabular-nums">
                      {upNext.done}/{upNext.total}
                    </span>
                  </span>
                </div>
                <span className={`${buttonVariants({ size: 'sm', variant: 'primary' })} w-fit shrink-0`}>
                  {upNext.done > 0 ? 'Continue' : 'Start'}
                  <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={1.75} />
                </span>
              </Link>
            ) : null}
            <div className="flex items-center justify-between gap-4">
              <Typography type="h5" weight="normal">
                {filterLabel}
              </Typography>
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
            {results.length > 0 ? (
              view === 'list' ? (
                <div className="flex flex-col gap-2">
                  {results.map((module) => (
                    <LessonRow key={module.id} module={module} recommended={module.id === recommendedId} />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {results.map((module) => (
                    <LessonCard key={module.id} module={module} recommended={module.id === recommendedId} />
                  ))}
                </div>
              )
            ) : (
              <div className="flex flex-col items-start gap-3 py-10">
                <Typography type="body-sm" color="muted">
                  {modules.length === 0
                    ? 'No modules yet.'
                    : trimmed
                      ? `Nothing matches “${query.trim()}”.`
                      : 'No modules here yet.'}
                </Typography>
                {trimmed || scope !== 'available' || statuses.length !== 2 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setScope('available');
                      setStatuses(['progress', 'done']);
                    }}
                    className="text-sm text-brand hover:opacity-70"
                  >
                    Show modules available to you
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
