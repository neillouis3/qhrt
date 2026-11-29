'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Button, Typography, buttonVariants } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon, Bookmark02Icon } from '@hugeicons/core-free-icons';
import AppCard from '@/components/ui/AppCard';
import CoverWash from '@/components/ui/CoverWash';
import UserPageShell, { PageHeader } from '@/components/layout/UserPageShell';
import { BreatheAid, MoonAid, MuscleAid, SenseAid } from '@/components/user/WindDownAids';
import { useSession } from '@/hooks/useSession';
import { usePinnedPractices } from '@/hooks/usePinnedPractices';
import { toDateKey } from '@/lib/dateKey';
import type { PinnedPractice } from '@/lib/pinnedPractices';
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
  type PracticeArt,
  type PracticeItem,
} from '@/lib/practices';
import { practiceTimeFromUser } from '@/lib/userSettings';

function Art({ kind }: { kind: PracticeArt }) {
  return (
    <span className="inline-grid size-14 max-h-14 shrink-0 place-items-center overflow-hidden [&_svg]:size-14">
      {kind === 'breathe' ? <BreatheAid className="size-14" /> : null}
      {kind === 'settle' || kind === 'pause' ? <MoonAid className="size-14" /> : null}
      {kind === 'muscles' ? <MuscleAid group="Shoulders" phase="release" className="h-12 w-auto" /> : null}
      {kind === 'orient' ? <SenseAid sense="feel" className="size-14" /> : null}
      {kind === 'grounding' ? <SenseAid sense="see" className="size-14" /> : null}
    </span>
  );
}

function minutesLabel(minutes: number) {
  return minutes === 1 ? '1 min' : `${minutes} min`;
}

function subscribe() {
  return () => {};
}

function PracticeCard({
  practice,
  pinned,
  pinPending,
  onTogglePin,
}: {
  practice: PracticeItem;
  pinned: boolean;
  pinPending: boolean;
  onTogglePin: () => void;
}) {
  return (
    <AppCard className="flex h-full flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <Art kind={practice.art} />
        <Typography type="body-xs" color="muted" className="shrink-0 whitespace-nowrap">
          {minutesLabel(practice.minutes)}
        </Typography>
      </div>
      <div className="flex flex-col gap-1">
        <Typography type="body" className="font-medium">
          {practice.title}
        </Typography>
        <Typography type="body-sm" color="muted">
          {practice.cue}
        </Typography>
      </div>
      <div className="mt-auto flex items-center justify-between gap-3">
        <Link
          href={practice.href}
          onClick={() => rememberPractice(practice.id)}
          className={`${buttonVariants({ size: 'sm', variant: 'outline' })} w-fit`}
        >
          Start
        </Link>
        <Button
          isIconOnly
          size="sm"
          variant="ghost"
          aria-label={pinned ? `Unpin ${practice.title} from Home` : `Pin ${practice.title} to Home`}
          aria-pressed={pinned}
          isPending={pinPending}
          isDisabled={pinPending}
          onPress={onTogglePin}
        >
          <HugeiconsIcon
            icon={Bookmark02Icon}
            size={16}
            strokeWidth={1.5}
            className={pinned ? 'text-foreground' : 'text-muted'}
          />
        </Button>
      </div>
    </AppCard>
  );
}

function PracticeWeek({ days }: { days: string[] }) {
  const week = lastSevenDays();
  const practiced = new Set(days);
  const count = week.filter((day) => practiced.has(day)).length;
  const today = toDateKey(new Date());

  return (
    <AppCard className="flex flex-col gap-4 p-5">
      <div className="flex flex-col gap-1">
        <Typography type="body-xs" color="muted">
          Your week
        </Typography>
        <Typography type="body">
          {count === 0
            ? 'No practice in the last 7 days yet'
            : count === 1
              ? 'You practiced on 1 of the last 7 days'
              : `You practiced on ${count} of the last 7 days`}
        </Typography>
      </div>
      <div className="grid grid-cols-7 gap-2" role="list" aria-label="Practice in the last 7 days">
        {week.map((day) => {
          const date = new Date(`${day}T12:00:00`);
          const label = date.toLocaleDateString(undefined, { weekday: 'short' });
          const done = practiced.has(day);
          return (
            <div
              key={day}
              role="listitem"
              aria-label={`${label}: ${done ? 'practiced' : 'no practice'}`}
              className="flex flex-col items-center gap-2"
            >
              <Typography type="body-xs" color="muted">
                {label}
              </Typography>
              <span
                className={`size-8 rounded-full ${
                  done ? 'bg-foreground/70' : 'bg-foreground/8'
                } ${day === today ? 'ring-2 ring-foreground/15 ring-offset-2 ring-offset-background' : ''}`}
                aria-hidden
              />
            </div>
          );
        })}
      </div>
    </AppCard>
  );
}

export default function PracticePage() {
  const { session } = useSession();
  const hour = useSyncExternalStore(subscribe, () => new Date().getHours(), () => null);
  const lastId = useSyncExternalStore(subscribe, readLastPracticeId, () => null);
  const daysRaw = useSyncExternalStore(subscribe, readPracticeDaysRaw, () => '');
  const { syncPins, isPinned, togglePin } = usePinnedPractices();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/user/pins', { signal: controller.signal, cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : { pins: [] }))
      .then((body: { pins?: PinnedPractice[] }) => syncPins(Array.isArray(body.pins) ? body.pins : []))
      .catch(() => {});
    return () => controller.abort();
  }, [syncPins]);

  const practiceTime = practiceTimeFromUser(session?.user) || null;
  const suggested = practiceById(suggestedPracticeId(practiceTime, hour)) ?? PRACTICE_CATALOG[1];
  const last = practiceById(lastId);
  const days = parsePracticeDays(daysRaw);

  const handlePin = async (practice: PracticeItem) => {
    setPendingId(practice.id);
    setPinError(null);
    try {
      await togglePin({ kind: practice.pinKind, id: practice.id, title: practice.title, href: practice.href });
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Could not update pin.');
    } finally {
      setPendingId(null);
    }
  };

  return (
    <UserPageShell wide="75">
      <PageHeader title="Practice" subtitle="Short practices for the moment you are in." />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Link
          href={suggested.href}
          onClick={() => rememberPractice(suggested.id)}
          className="flex flex-col overflow-hidden rounded-lg bg-default/30 transition-colors hover:bg-default/50"
        >
          <CoverWash seed={suggested.id} band />
          <span className="flex flex-1 flex-col gap-4 p-5 sm:flex-row sm:items-end sm:justify-between">
            <span className="flex min-w-0 items-center gap-4">
              <Art kind={suggested.art} />
              <span className="flex min-w-0 flex-col gap-1">
                <Typography type="body-xs" color="muted">
                  {`For right now · ${minutesLabel(suggested.minutes)}`}
                </Typography>
                <Typography type="h4" weight="normal">
                  {suggested.title}
                </Typography>
                <Typography type="body-sm" color="muted">
                  {suggested.cue}
                </Typography>
              </span>
            </span>
            <span className={`${buttonVariants({ size: 'sm', variant: 'primary' })} w-fit shrink-0`}>Start</span>
          </span>
        </Link>

        <div className="flex flex-col gap-4">
          <PracticeWeek days={days} />
          {last ? (
            <AppCard className="flex items-center justify-between gap-3 p-5">
              <div className="flex min-w-0 flex-col gap-1">
                <Typography type="body-xs" color="muted">
                  Last opened
                </Typography>
                <Typography type="body" className="truncate">
                  {last.title}
                </Typography>
              </div>
              <Link
                href={last.href}
                onClick={() => rememberPractice(last.id)}
                className={`${buttonVariants({ size: 'sm', variant: 'outline' })} w-fit shrink-0`}
              >
                Open again
              </Link>
            </AppCard>
          ) : null}
        </div>
      </div>

      {pinError ? (
        <Typography type="body-sm" className="text-danger">
          {pinError}
        </Typography>
      ) : null}

      {PRACTICE_NEEDS.map((need) => {
        const items = PRACTICE_CATALOG.filter((practice) => practice.need === need.id);
        if (items.length === 0) return null;
        return (
          <section key={need.id} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <Typography type="h4" weight="normal">
                {need.title}
              </Typography>
              <Typography type="body-sm" color="muted">
                {need.description}
              </Typography>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((practice) => (
                <PracticeCard
                  key={practice.id}
                  practice={practice}
                  pinned={isPinned(practice.pinKind, practice.id)}
                  pinPending={pendingId === practice.id}
                  onTogglePin={() => void handlePin(practice)}
                />
              ))}
            </div>
          </section>
        );
      })}

      <AppCard className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <Typography type="body">Notice a change?</Typography>
          <Typography type="body-sm" color="muted">
            One line in your diary after a practice helps you see what works for you.
          </Typography>
        </div>
        <Link href="/diary" className="group flex w-fit shrink-0 items-center gap-1 text-sm hover:opacity-70">
          Write in your diary
          <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={1.5} />
        </Link>
      </AppCard>
    </UserPageShell>
  );
}
