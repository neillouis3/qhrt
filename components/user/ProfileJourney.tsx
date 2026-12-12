'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Typography } from '@heroui/react';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import {
  Award01Icon,
  BookOpen01Icon,
  CheckListIcon,
  Mail01Icon,
  Note04Icon,
  SparklesIcon,
  Sun03Icon,
} from '@hugeicons/core-free-icons';
import type { JourneyItem, JourneyKind, JourneySummary } from '@/app/api/user/journey/route';

export type JourneyFilter = 'all' | 'learning' | 'reflections' | 'results' | 'journal';
type Filter = JourneyFilter;

const FILTERS: { id: Filter; label: string; kinds: JourneyKind[] | null }[] = [
  { id: 'all', label: 'All', kinds: null },
  { id: 'learning', label: 'Learning', kinds: ['chapter', 'module'] },
  { id: 'reflections', label: 'Reflections', kinds: ['reflection'] },
  { id: 'results', label: 'Results', kinds: ['result'] },
  { id: 'journal', label: 'Journal', kinds: ['journal'] },
];

const ICONS: Record<JourneyKind, IconSvgElement> = {
  joined: Sun03Icon,
  chapter: BookOpen01Icon,
  module: Award01Icon,
  reflection: SparklesIcon,
  result: CheckListIcon,
  journal: Note04Icon,
  message: Mail01Icon,
};

function monthLabel(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

const KIND_STYLE: Record<JourneyKind, { label: string; tint: string }> = {
  joined: { label: 'Joined', tint: 'bg-brand/10 text-brand' },
  chapter: { label: 'Chapter', tint: 'bg-accent/10 text-accent' },
  module: { label: 'Module finished', tint: 'bg-brand/15 text-brand' },
  reflection: { label: 'Reflection', tint: 'bg-warning/15 text-warning' },
  result: { label: 'Check-in', tint: 'bg-success/15 text-success' },
  journal: { label: 'Journal', tint: 'bg-default/50 text-foreground/70' },
  message: { label: 'Message', tint: 'bg-default/50 text-foreground/70' },
};

function timeLabel(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

function groupByDay(items: JourneyItem[]) {
  const days: { key: string; date: Date; items: JourneyItem[] }[] = [];
  for (const item of items) {
    const date = new Date(item.at);
    const key = date.toDateString();
    const last = days[days.length - 1];
    if (last && last.key === key) last.items.push(item);
    else days.push({ key, date, items: [item] });
  }
  return days;
}

function JourneyRow({ item }: { item: JourneyItem }) {
  const style = KIND_STYLE[item.kind];
  const highlight = item.kind === 'module';
  const detail = item.detail && item.detail.toLowerCase() !== style.label.toLowerCase() ? item.detail : '';
  const subtitle = highlight && detail ? detail : [style.label, detail].filter(Boolean).join(' · ');
  const body = (
    <>
      <span className={`grid size-8 shrink-0 place-items-center rounded-full ${style.tint}`}>
        <HugeiconsIcon icon={ICONS[item.kind]} size={15} strokeWidth={1.75} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={`truncate text-sm ${highlight ? 'font-semibold' : 'font-medium'}`}>{item.title}</span>
        <span className="truncate text-xs text-muted">{subtitle}</span>
      </span>
      <span className="shrink-0 text-[11px] text-muted tabular-nums">{timeLabel(item.at)}</span>
    </>
  );
  const className = '-mx-2 flex items-center gap-3 rounded-xl px-2 py-1.5';
  return (
    <li>
      {item.href ? (
        <Link href={item.href} className={`${className} transition-colors hover:bg-default/30`}>
          {body}
        </Link>
      ) : (
        <div className={className}>{body}</div>
      )}
    </li>
  );
}

export function journeyFilterFromParam(value: string | null): JourneyFilter {
  return FILTERS.some((item) => item.id === value) ? (value as JourneyFilter) : 'all';
}

export default function ProfileJourney({
  filter,
  onFilterChange,
}: {
  filter: JourneyFilter;
  onFilterChange: (filter: JourneyFilter) => void;
}) {
  const [items, setItems] = useState<JourneyItem[] | null>(null);
  const [summary, setSummary] = useState<JourneySummary | null>(null);
  const [error, setError] = useState('');
  const setFilter = onFilterChange;

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/user/journey', { signal: controller.signal, cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not load your journey.');
        setItems(data.items ?? []);
        setSummary(data.summary ?? null);
      })
      .catch((err) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Could not load your journey.');
      });
    return () => controller.abort();
  }, []);

  const groups = useMemo(() => {
    const kinds = FILTERS.find((item) => item.id === filter)?.kinds;
    const visible = (items ?? []).filter((item) => !kinds || kinds.includes(item.kind));
    const byMonth: { month: string; items: JourneyItem[] }[] = [];
    for (const item of visible) {
      const month = monthLabel(item.at);
      const last = byMonth[byMonth.length - 1];
      if (last && last.month === month) last.items.push(item);
      else byMonth.push({ month, items: [item] });
    }
    return byMonth;
  }, [items, filter]);

  if (error) return <p className="text-sm text-danger">{error}</p>;
  if (!items) return <div className="h-40 animate-pulse rounded-2xl bg-default/30" />;

  const stats = summary
    ? [
        { label: 'Chapters finished', value: summary.chapters },
        { label: 'Modules finished', value: summary.modules },
        { label: 'Reflections', value: summary.reflections },
        { label: 'Check-ins', value: summary.results },
        { label: 'Journal entries', value: summary.journal },
        ...(summary.daysSinceJoined !== null ? [{ label: 'Days with QHRT', value: summary.daysSinceJoined }] : []),
      ]
    : [];

  return (
    <div className="flex flex-col gap-8">
      {stats.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {stats.map((stat) => (
            <div key={stat.label} className="flex flex-col gap-0.5 rounded-2xl bg-default/25 px-4 py-3">
              <span className="text-2xl tracking-tight tabular-nums">{stat.value}</span>
              <span className="text-xs text-muted">{stat.label}</span>
            </div>
          ))}
        </div>
      ) : null}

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

      {groups.length === 0 ? (
        <p className="text-sm text-muted">
          Nothing here yet. Chapters, reflections, check-ins, and journal entries will build your timeline as you go.
        </p>
      ) : (
        <div className="flex flex-col gap-8">
          {groups.map((group) => (
            <section key={group.month} className="flex flex-col gap-3">
              <Typography type="h5" weight="normal">
                {group.month}
              </Typography>
              <ol className="flex flex-col divide-y divide-border">
                {groupByDay(group.items).map((day) => (
                  <li key={day.key} className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-2 py-3">
                    <div className="flex flex-col items-start pt-1.5">
                      <span className="text-lg leading-none tabular-nums">{day.date.getDate()}</span>
                      <span className="mt-1 text-[11px] text-muted">
                        {day.date.toLocaleDateString(undefined, { weekday: 'short' })}
                      </span>
                    </div>
                    <ul className="flex min-w-0 flex-col gap-0.5">
                      {day.items.map((item) => (
                        <JourneyRow key={item.id} item={item} />
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
