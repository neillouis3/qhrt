'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Button, Typography, buttonVariants } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  FlashIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
} from '@hugeicons/core-free-icons';
import NotificationBell from '@/components/nav/NotificationBell';
import AppCard from '@/components/ui/AppCard';
import { toDateKey } from '@/lib/dateKey';
import { useLocale } from '@/context/LocaleContext';
import { useHomeTime } from '@/hooks/useHomeTime';
import type { GentlePresence } from '@/lib/gentlePresence';
import type { CheckInWeekDay, HomeCheckInValue } from '@/lib/homeCheckIn';
import { weekHasCheckIns } from '@/lib/homeCheckIn';
import {
  averageMoodLabel,
  moodLabel,
  type HomeDiaryStats as HomeDiaryStatsData,
} from '@/lib/diaryStats';
import type { DiaryMood } from '@/lib/types/diary';
import type { HomeSkyBlend } from '@/lib/timeOfDay';
import type { TutorialStep } from '@/lib/home';
import { TutorialAid } from '@/components/home/TutorialAids';
import { firstNameFromUser, type NameSource } from '@/lib/userName';

/** Shared thumbs-up/down control (Home greeting + Diary). */
export function CheckInButtons({
  value,
  loading = false,
  disabled = false,
  onPick,
  size = 'sm',
}: {
  value: HomeCheckInValue | null;
  loading?: boolean;
  disabled?: boolean;
  onPick: (value: HomeCheckInValue) => void;
  size?: 'sm' | 'md';
}) {
  const { t } = useLocale();
  const locked = disabled || loading || value !== null;

  return (
    <div className="flex items-center gap-2">
      <Button
        isIconOnly
        size={size}
        variant="tertiary"
        aria-label={t('home.checkInAria.doingWell')}
        aria-pressed={value === 'up'}
        isDisabled={locked || value === 'down'}
        onPress={() => onPick('up')}
        className={
          value === 'up' ? 'opacity-100 data-[disabled]:opacity-100' : undefined
        }
      >
        <HugeiconsIcon
          icon={ThumbsUpIcon}
          size={size === 'md' ? 20 : 18}
          strokeWidth={1.75}
          className={value === 'up' ? 'text-blue-500' : 'text-muted'}
        />
      </Button>
      <Button
        isIconOnly
        size={size}
        variant="tertiary"
        aria-label={t('home.checkInAria.toughDay')}
        aria-pressed={value === 'down'}
        isDisabled={locked || value === 'up'}
        onPress={() => onPick('down')}
        className={
          value === 'down' ? 'opacity-100 data-[disabled]:opacity-100' : undefined
        }
      >
        <HugeiconsIcon
          icon={ThumbsDownIcon}
          size={size === 'md' ? 20 : 18}
          strokeWidth={1.75}
          className={value === 'down' ? 'text-blue-950' : 'text-muted'}
        />
      </Button>
    </div>
  );
}

export function HomeGentleStreak({ presence }: { presence: GentlePresence }) {
  const { t } = useLocale();
  const days = presence.streakDays;
  if (days <= 0) return null;
  const message = days === 1 ? t('home.presence.one') : t('home.presence.many', { count: days });

  return (
    <div className="flex items-center gap-0.5" aria-label={message}>
      <HugeiconsIcon icon={FlashIcon} size={28} strokeWidth={1.75} className="text-foreground" aria-hidden />
      <Typography type="h4" weight="normal" className="tabular-nums">
        {days}
      </Typography>
    </div>
  );
}

function withFlankingDays(week: CheckInWeekDay[]): CheckInWeekDay[] {
  const firstDay = week[0];
  const lastDay = week[week.length - 1];
  if (week.length !== 7 || !firstDay || !lastDay || week.some((day) => day.edge)) return week;
  const first = new Date(`${firstDay.date}T12:00:00`);
  const last = new Date(`${lastDay.date}T12:00:00`);
  const before = new Date(first);
  before.setDate(first.getDate() - 1);
  const after = new Date(last);
  after.setDate(last.getDate() + 1);
  return [
    { date: toDateKey(before), value: null, edge: true },
    ...week,
    { date: toDateKey(after), value: null, edge: true },
  ];
}

export function HomeMoodWeek({ week }: { week: CheckInWeekDay[] }) {
  const { t } = useLocale();
  if (!weekHasCheckIns(week)) return null;
  const days = withFlankingDays(week);
  const todayKey = toDateKey(new Date());

  return (
    <div
      className="[mask-image:linear-gradient(to_right,transparent,black_14%,black_86%,transparent)] [-webkit-mask-image:linear-gradient(to_right,transparent,black_14%,black_86%,transparent)]"
      role="list"
      aria-label={t('home.checkInWeek')}
    >
      <div
        className="grid"
        style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
      >
        {days.map((day, index) => {
          const date = new Date(`${day.date}T12:00:00`);
          const dayLabel = date.toLocaleDateString(undefined, { weekday: 'short' });
          const isToday = day.date === todayKey;
          const isEdge = day.edge === true || (days.length > 7 && (index === 0 || index === days.length - 1));
          const ariaDay =
            day.value === 'up'
              ? t('home.checkInAria.dayUp', { day: dayLabel })
              : day.value === 'down'
                ? t('home.checkInAria.dayDown', { day: dayLabel })
                : t('home.checkInAria.dayNone', { day: dayLabel });

          return (
            <div
              key={day.date}
              role="listitem"
              aria-label={ariaDay}
              aria-current={isToday ? 'date' : undefined}
              className={`flex flex-col items-center gap-2 ${isEdge ? 'opacity-60 blur-[2px]' : ''}`}
            >
              <Typography type="body-sm">{dayLabel}</Typography>
              <span
                className={`size-1.5 rounded-full ${day.value ? 'bg-muted' : 'bg-transparent'}`}
                aria-hidden
              />
              <span
                className={`flex size-9 items-center justify-center rounded-full text-sm tabular-nums ${
                  isToday ? 'bg-foreground/12 text-foreground' : 'text-muted'
                }`}
              >
                {date.getDate()}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function HomeRail({
  title,
  meta,
  count,
  children,
}: {
  title: ReactNode;
  meta?: ReactNode;
  count: number;
  children: ReactNode;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  useEffect(() => {
    const node = railRef.current;
    if (!node) return;

    const update = () => {
      const max = node.scrollWidth - node.clientWidth;
      setCanPrev(node.scrollLeft > 4);
      setCanNext(max - node.scrollLeft > 4);
    };

    update();
    node.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => {
      node.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, [count]);

  const scrollByCard = (direction: -1 | 1) => {
    const node = railRef.current;
    if (!node) return;
    const card = node.querySelector(':scope > *') as HTMLElement | null;
    const gap = 12;
    const amount = (card?.offsetWidth ?? node.clientWidth * 0.3) + gap;
    node.scrollBy({ left: direction * amount, behavior: 'smooth' });
  };

  const showArrows = canPrev || canNext;

  return (
    <div className="flex min-w-0 w-full flex-col gap-4">
      <div className="flex items-center gap-3">
        <Typography type="h5" weight="normal">
          {title}
        </Typography>
        {meta ? (
          <Typography type="body-sm" color="muted">
            {meta}
          </Typography>
        ) : null}
        {showArrows ? (
          <div className="ms-auto flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              isIconOnly
              aria-label="Previous"
              isDisabled={!canPrev}
              onPress={() => scrollByCard(-1)}
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} size={18} strokeWidth={1.5} />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              isIconOnly
              aria-label="Next"
              isDisabled={!canNext}
              onPress={() => scrollByCard(1)}
            >
              <HugeiconsIcon icon={ArrowRight01Icon} size={18} strokeWidth={1.5} />
            </Button>
          </div>
        ) : null}
      </div>

      <div
        ref={railRef}
        className="getting-started-rail flex w-full min-w-0 snap-x snap-proximity gap-3 overflow-x-auto overscroll-x-contain"
      >
        {children}
      </div>
    </div>
  );
}

export function HomeTutorial({ steps }: { steps: TutorialStep[] }) {
  const { t } = useLocale();

  if (steps.every((step) => step.status === 'complete')) {
    return null;
  }

  const completedCount = steps.filter((step) => step.status === 'complete').length;

  return (
    <HomeRail
      title={t('home.tutorial.title')}
      meta={t('home.tutorial.progress', { done: completedCount, total: steps.length })}
      count={steps.length}
    >
        {steps.map((step) => {
          const done = step.status === 'complete';
          return (
            <AppCard
              key={step.id}
              className={`h-full w-[calc(100%-3.25rem)] shrink-0 snap-start p-4 sm:w-[calc((100%-2.25rem)/3.5)] sm:p-5 ${done ? 'opacity-45' : ''}`}
            >
              <div className="flex h-full flex-col justify-between gap-4">
                <div className="flex min-w-0 flex-col gap-3">
                  <span className="flex size-16 items-center justify-center">
                    <TutorialAid id={step.id} />
                  </span>
                  <div className="flex min-w-0 flex-col gap-1">
                    <AppCard.Title className="font-normal tracking-tight">{step.title}</AppCard.Title>
                    <Typography type="body-sm" color="muted">
                      {step.description}
                    </Typography>
                  </div>
                </div>
                <Link
                  href={step.href}
                  className={`${buttonVariants({ size: 'sm', variant: 'outline' })} w-fit`}
                >
                  {done ? t('home.tutorial.again') : t('home.tutorial.go')}
                </Link>
              </div>
            </AppCard>
          );
        })}
    </HomeRail>
  );
}

function DiaryMoodBar({ mood, hasEntry }: { mood: DiaryMood | null; hasEntry: boolean }) {
  const height = mood != null ? `${(mood / 5) * 100}%` : '0%';

  return (
    <div className="flex h-12 w-full flex-col items-center justify-end gap-1">
      <div className="flex h-9 w-2.5 items-end justify-center rounded-full bg-default/50">
        <div
          className={`w-full rounded-full transition-all ${
            mood != null ? 'bg-foreground/35' : hasEntry ? 'bg-muted/40' : 'bg-transparent'
          }`}
          style={{ height }}
        />
      </div>
    </div>
  );
}

export function HomeDiaryStats({ stats }: { stats: HomeDiaryStatsData }) {
  const { t } = useLocale();
  const avgLabel = averageMoodLabel(stats.averageMoodThisWeek);
  const todayLabel = moodLabel(stats.todayMood);

  if (stats.totalEntries === 0) return null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <Typography type="h5" weight="normal">
          {t('home.diary.section')}
        </Typography>
        <Link href="/journal" className={buttonVariants({ size: 'sm', variant: 'ghost' })}>
          {t('home.diary.open')}
        </Link>
      </div>

      <AppCard className="flex flex-col gap-5 p-5">
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Typography type="body-sm" color="muted">
            {t('home.diary.entriesWeek')}{' '}
            <span className="text-foreground tabular-nums">{stats.entriesThisWeek}</span>
          </Typography>
          <Typography type="body-sm" color="muted">
            {t('home.diary.streak')}{' '}
            <span className="text-foreground tabular-nums">{stats.streakDays}</span>
          </Typography>
          <Typography type="body-sm" color="muted">
            {t('home.diary.avgWeek')} <span className="text-foreground">{avgLabel ?? '—'}</span>
          </Typography>
          <Typography type="body-sm" color="muted">
            {t('home.diary.today')}{' '}
            <span className="text-foreground">
              {todayLabel ?? (stats.todayHasEntry ? t('home.diary.written') : '—')}
            </span>
          </Typography>
        </div>
        <div className="grid grid-cols-7 gap-2">
          {stats.week.map((day) => (
            <div key={day.date} className="flex flex-col items-center gap-2">
              <DiaryMoodBar mood={day.mood} hasEntry={day.hasEntry} />
              <Typography type="body-xs" color="muted" className="text-[11px]">
                {day.weekday}
              </Typography>
            </div>
          ))}
        </div>
      </AppCard>
    </div>
  );
}

function greetingKeyForHour(hour: number): 'hello' | 'morning' | 'afternoon' | 'evening' {
  if (hour < 5) return 'hello';
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

export function UserGreeting({
  user,
  presence = null,
}: {
  user: NameSource;
  presence?: GentlePresence | null;
}) {
  const { t } = useLocale();
  const name = firstNameFromUser(user);
  const greeting = t(`home.greeting.${greetingKeyForHour(new Date().getHours())}`);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-4">
        <Typography type="h1" weight="normal">
          {greeting}, {name}
        </Typography>
        <div className="flex shrink-0 items-center gap-3">
          {presence ? <HomeGentleStreak presence={presence} /> : null}
          <NotificationBell />
        </div>
      </div>
    </div>
  );
}

function SkyLayers({ blend }: { blend: HomeSkyBlend }) {
  return (
    <>
      <div className="home-ambient__layer home-ambient__layer--night" style={{ opacity: blend.night }} />
      <div className="home-ambient__layer home-ambient__layer--dawn" style={{ opacity: blend.dawn }} />
      <div className="home-ambient__layer home-ambient__layer--day" style={{ opacity: blend.day }} />
      <div
        className="home-ambient__layer home-ambient__layer--afternoon"
        style={{ opacity: blend.afternoon }}
      />
    </>
  );
}

export function HomePageChrome({ children }: { children: React.ReactNode }) {
  const { sky, skyOpacity } = useHomeTime();
  const accentWarm = Math.min(1, sky.dawn + sky.day + sky.afternoon) * 0.65;
  const accentCool = Math.min(1, sky.night * 0.85 + sky.dawn * 0.35) * 0.6;

  return (
    <div className="relative isolate flex w-full min-h-full flex-1 flex-col -mt-[var(--app-navbar-height)] pt-[var(--app-navbar-height)]">
      <div
        aria-hidden
        className="home-ambient pointer-events-none absolute inset-0 z-0 min-h-full overflow-visible"
      >
        <div className="home-ambient__blobs" style={{ opacity: skyOpacity }}>
          <div className="home-ambient__glob home-ambient__glob--main">
            <SkyLayers blend={sky} />
          </div>
          <div
            className="home-ambient__glob home-ambient__glob--left"
            style={{ opacity: 0.25 + accentCool * 0.35 }}
          >
            <div className="home-ambient__layer home-ambient__layer--night" style={{ opacity: sky.night }} />
            <div className="home-ambient__layer home-ambient__layer--dawn" style={{ opacity: sky.dawn * 0.9 }} />
          </div>
          <div
            className="home-ambient__glob home-ambient__glob--right"
            style={{ opacity: 0.2 + accentWarm * 0.4 }}
          >
            <div className="home-ambient__layer home-ambient__layer--day" style={{ opacity: sky.day }} />
            <div
              className="home-ambient__layer home-ambient__layer--afternoon"
              style={{ opacity: sky.afternoon * 0.95 }}
            />
          </div>
          <div
            className="home-ambient__glob home-ambient__glob--mist"
            style={{ opacity: 0.15 + sky.night * 0.22 + sky.dawn * 0.12 }}
          >
            <div className="home-ambient__layer home-ambient__layer--night" style={{ opacity: 0.75 }} />
          </div>
        </div>
        <div className="home-ambient__veil" />
      </div>
      <div className="relative z-10 flex w-full flex-1 flex-col">{children}</div>
    </div>
  );
}
