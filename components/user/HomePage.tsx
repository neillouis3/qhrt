'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Typography, buttonVariants } from '@heroui/react';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import {
  ArrowRight01Icon,
  BookOpen01Icon,
  Note04Icon,
  Leaf01Icon,
  UserIcon,
} from '@hugeicons/core-free-icons';
import AppCard from '@/components/ui/AppCard';
import CoverWash from '@/components/ui/CoverWash';
import CrisisResources from '@/components/ui/CrisisResources';
import BundlePromoModal from '@/components/billing/BundlePromoModal';
import {
  HomeMoodWeek,
  HomeTutorial,
  readSeenNotificationIds,
  UserGreeting,
} from '@/components/home/HomeDashboardSections';
import HomeAnnouncement from '@/components/home/HomeAnnouncement';
import SessionRow from '@/components/session/SessionRow';
import { useLocale } from '@/context/LocaleContext';
import UserPageShell from '@/components/layout/UserPageShell';
import { idlePracticeNext, type HomeActivityItem, type HomeNext, type TutorialStep } from '@/lib/home';
import type { GentlePresence } from '@/lib/gentlePresence';
import type { CheckInWeekDay, HomeCheckInValue } from '@/lib/homeCheckIn';
import { readStartingOutDone, withStartingOutStatus } from '@/lib/startingOut';
import type { LearningModule } from '@/lib/modules';
import type { PinnedPractice } from '@/lib/pinnedPractices';
import type { NameSource } from '@/lib/userName';
import { homeCheckInFromUser, practiceTimeFromUser } from '@/lib/userSettings';
import { statusLabel } from '@/lib/sessionUi';

export interface HomeDashboardData {
  next?: HomeNext;
  activity?: HomeActivityItem[];
  tutorial?: TutorialStep[];
  gentlePresence?: GentlePresence;
  pins?: PinnedPractice[];
  checkInWeek?: CheckInWeekDay[];
  checkIn?: HomeCheckInValue | null;
  modules?: LearningModule[];
}

function withFoundationLesson(steps: TutorialStep[], modules: LearningModule[]): TutorialStep[] {
  const foundation = modules.find((module) => module.slug === 'qhrt-foundation');
  if (!foundation) return steps;
  const nextLesson = foundation.lessons
    .slice()
    .sort((a, b) => a.position - b.position)
    .find((lesson) => !lesson.completedAt);
  const href = nextLesson?.href ?? `/modules/${foundation.slug}`;
  return steps.map((step) => (step.id === 'starting-out' ? { ...step, href } : step));
}

interface HomePageProps {
  userId?: string;
  user?: NameSource;
  intakeCompleted?: boolean;
  initialDashboard?: HomeDashboardData | null;
}

const BROWSE_HREFS = [
  { key: 'diary', href: '/journal', tone: 'bloom' },
  { key: 'assessments', href: '/lessons', tone: 'meadow' },
  { key: 'breathe', href: '/breathe', tone: 'mist' },
  { key: 'practice', href: '/practice', tone: 'dusk' },
] as const;

function BrowseWash({ tone }: { tone: (typeof BROWSE_HREFS)[number]['tone'] }) {
  return (
    <div className={`browse-card-wash browse-card-wash--${tone}`} aria-hidden>
      <span className="browse-card-wash__blob browse-card-wash__blob--a" />
      <span className="browse-card-wash__blob browse-card-wash__blob--b" />
      <span className="browse-card-wash__blob browse-card-wash__blob--c" />
    </div>
  );
}

function nextIcon(href: string): IconSvgElement {
  if (href.startsWith('/diary') || href.startsWith('/journal')) return Note04Icon;
  if (href.startsWith('/onboarding')) return UserIcon;
  if (href.startsWith('/modules') || href.startsWith('/lessons')) return BookOpen01Icon;
  return Leaf01Icon;
}

function fallbackNext(intakeCompleted: boolean, practiceTime?: string | null): HomeNext {
  if (!intakeCompleted) {
    return {
      kind: 'onboarding',
      title: 'Choose your focus',
      description: 'Tell us what you want to work on so we can suggest workbooks. You can skip any time.',
      cta: 'Continue',
      href: '/onboarding',
    };
  }
  return idlePracticeNext(practiceTime);
}

function ongoingModules(modules: LearningModule[]) {
  return modules
    .filter((module) => module.access !== 'locked' && module.lessons.length > 0)
    .map((module) => {
      const done = module.lessons.filter((lesson) => lesson.completedAt).length;
      const total = module.lessons.length;
      const nextLesson = module.lessons
        .slice()
        .sort((a, b) => a.position - b.position)
        .find((lesson) => !lesson.completedAt);
      return {
        module,
        done,
        total,
        href: nextLesson?.href ?? `/modules/${module.slug}`,
      };
    })
    .filter((item) => item.done < item.total)
    .sort(
      (a, b) =>
        Number(b.done > 0) - Number(a.done > 0) || a.module.displayOrder - b.module.displayOrder
    );
}

function actionForStatus(status: string): { label: string; variant: 'primary' | 'outline' } {
  if (status === 'completed') return { label: 'View', variant: 'outline' };
  return { label: 'Resume', variant: 'outline' };
}

export default function HomePage({
  userId,
  user,
  intakeCompleted = false,
  initialDashboard = null,
}: HomePageProps) {
  const router = useRouter();
  const { t } = useLocale();
  const [next, setNext] = useState<HomeNext>(
    () => initialDashboard?.next ?? fallbackNext(intakeCompleted, practiceTimeFromUser(user) || null)
  );
  const [activity, setActivity] = useState<HomeActivityItem[]>(() => initialDashboard?.activity ?? []);
  const [tutorial, setTutorial] = useState<TutorialStep[]>(() =>
    withStartingOutStatus(initialDashboard?.tutorial ?? [], readStartingOutDone(userId))
  );
  const [loading, setLoading] = useState(() => initialDashboard == null && Boolean(userId));
  const [gentlePresence, setGentlePresence] = useState<GentlePresence | null>(
    () => initialDashboard?.gentlePresence ?? null
  );
  const [checkInWeek, setCheckInWeek] = useState<CheckInWeekDay[]>(() => initialDashboard?.checkInWeek ?? []);
  const [modules, setModules] = useState<LearningModule[]>(() => initialDashboard?.modules ?? []);
  const [seenIds] = useState<string[]>(() => readSeenNotificationIds(userId));
  const skipInitialFetch = useRef(initialDashboard != null);
  const showCheckIn = homeCheckInFromUser(user);
  const ongoing = ongoingModules(modules);
  const currentTutorial = tutorial.find((step) => step.status === 'current');
  const nextStepRepeatsTutorial =
    !intakeCompleted || (currentTutorial != null && currentTutorial.href === next.href);
  const showSuggestedNext =
    next.kind !== 'assessment' && !nextStepRepeatsTutorial && ongoing[0]?.href !== next.href;

  const fetchNext = useCallback(async () => {
    try {
      const res = await fetch('/api/user/dashboard');
      if (!res.ok) return;
      const data = (await res.json()) as HomeDashboardData;
      if (data.next) setNext(data.next);
      if (data.activity) setActivity(data.activity);
      if (data.tutorial) setTutorial(withStartingOutStatus(data.tutorial, readStartingOutDone(userId)));
      if (data.gentlePresence) setGentlePresence(data.gentlePresence);
      if (Array.isArray(data.checkInWeek)) setCheckInWeek(data.checkInWeek);
      if (Array.isArray(data.modules)) setModules(data.modules);
    } catch (err) {
      console.error('[HomePage] Failed to fetch next step:', err);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (skipInitialFetch.current) {
      skipInitialFetch.current = false;
      return;
    }
    if (userId) void fetchNext();
    else setLoading(false);
  }, [userId, fetchNext]);

  return (
    <UserPageShell wide="75" transparentBg>
      {loading ? (
        <div role="status" aria-live="polite" className="sr-only">
          {t('home.nextStep.loading')}
        </div>
      ) : (
      <div className="home-enter flex flex-col gap-10">
      <UserGreeting
        user={user}
        userId={userId}
        presence={gentlePresence}
        notifications={activity}
        initialSeenIds={seenIds}
      />

      <HomeAnnouncement userId={userId} />

      {showCheckIn && checkInWeek.length > 0 ? (
        <HomeMoodWeek week={checkInWeek} />
      ) : null}

      {ongoing.length > 0 ? (
        <div className="flex flex-col gap-3">
          <Typography type="body" className="font-normal">
            {t('home.continue.title')}
          </Typography>
          <div className="flex flex-wrap items-stretch gap-3">
            {ongoing.map((item) => (
              <AppCard key={item.module.id} className="flex w-full max-w-sm flex-col overflow-hidden p-0">
                <CoverWash seed={item.module.slug} band />
                <div className="flex flex-1 flex-col gap-3 p-4">
                  <Typography type="body" className="font-medium tracking-tight">
                    {item.module.title}
                  </Typography>
                  <div className="flex max-w-xs flex-col gap-1.5">
                    <div className="h-1 overflow-hidden rounded-full bg-foreground/10">
                      <div
                        className="h-full rounded-full bg-foreground/45"
                        style={{ width: `${Math.round((item.done / item.total) * 100)}%` }}
                      />
                    </div>
                    <Typography type="body-xs" color="muted">
                      {t('home.continue.chapters', { done: item.done, total: item.total })}
                    </Typography>
                  </div>
                  <Link
                    href={item.href}
                    className={`${buttonVariants({ size: 'sm', variant: 'primary' })} mt-auto w-fit`}
                  >
                    {t('home.continue.cta')}
                  </Link>
                </div>
              </AppCard>
            ))}
            <AppCard className="flex w-full max-w-sm flex-col overflow-hidden p-0">
              <CoverWash seed="all-modules" band />
              <div className="flex flex-1 flex-col gap-3 p-4">
                <Typography type="body" className="font-medium tracking-tight">
                  {t('home.continue.all')}
                </Typography>
                <Typography type="body-sm" color="muted">
                  {t('home.continue.allDetail')}
                </Typography>
                <Link
                  href="/lessons"
                  className={`${buttonVariants({ size: 'sm', variant: 'primary' })} mt-auto w-fit`}
                >
                  {t('home.continue.allCta')}
                </Link>
              </div>
            </AppCard>
          </div>
        </div>
      ) : null}

      {showSuggestedNext ? (
        <div className="flex flex-col gap-3">
          <Typography type="body" className="font-normal">
            {t('home.nextStep.label')}
          </Typography>
          <Link
            href={next.href}
            className="group flex max-w-2xl items-center gap-4 rounded-2xl bg-default/30 px-4 py-3.5 transition-colors hover:bg-default/50"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-background text-foreground">
              <HugeiconsIcon icon={nextIcon(next.href)} size={20} strokeWidth={1.5} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-sm font-medium">{next.title}</span>
              <span className="line-clamp-1 text-sm text-muted">{next.description}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1 text-sm text-muted transition-colors group-hover:text-foreground">
              {next.cta}
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                size={16}
                strokeWidth={1.5}
                className="transition-transform group-hover:translate-x-0.5"
              />
            </span>
          </Link>
        </div>
      ) : null}

      {tutorial.length > 0 ? (
        <HomeTutorial steps={withFoundationLesson(tutorial, modules)} />
      ) : null}

      {activity.length > 0 ? (
          <div className="flex flex-col gap-3">
            <Typography type="body" className="font-normal">
              {t('home.recent')}
            </Typography>
            <div className="flex flex-col gap-3">
              {activity.map((item) => {
                const action = actionForStatus(item.status);
                return (
                  <SessionRow
                    key={`${item.kind}-${item.id}`}
                    title={item.title}
                    time={item.detail}
                    status={statusLabel(item.status)}
                    actionLabel={action.label}
                    actionVariant={action.variant}
                    onAction={() => router.push(item.href)}
                  />
                );
              })}
            </div>
          </div>
      ) : null}

      <div className="flex flex-col gap-3">
        <Typography type="body" className="font-normal">
          {t('home.browse.title')}
        </Typography>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {BROWSE_HREFS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="block rounded-lg transition-transform duration-300 hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
              <AppCard className="relative h-full min-h-32 overflow-hidden p-0">
                <BrowseWash tone={item.tone} />
                <div className="relative z-10 flex h-full min-h-32 items-end p-5">
                  <AppCard.Title className="font-normal tracking-tight">
                    {t(`home.browse.${item.key}`)}
                  </AppCard.Title>
                </div>
              </AppCard>
            </Link>
          ))}
        </div>
      </div>

      <CrisisResources variant="compact" />
      </div>
      )}
      {userId ? <BundlePromoModal /> : null}
    </UserPageShell>
  );
}
