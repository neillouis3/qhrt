'use client';

import { Suspense, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Typography, buttonVariants } from '@heroui/react';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import {
  ArrowRight01Icon,
  Calendar03Icon,
  Clock01Icon,
  PencilEdit02Icon,
  Sun03Icon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import UserPageShell from '@/components/layout/UserPageShell';
import AchievementBadge from '@/components/user/AchievementBadge';
import ProfileAccess, { type AccessData } from '@/components/user/ProfileAccess';
import ProfileInbox from '@/components/user/ProfileInbox';
import ProfileJourney, { journeyFilterFromParam, type JourneyFilter } from '@/components/user/ProfileJourney';
import ProfileReflections from '@/components/user/ProfileReflections';
import { useInboxUnread } from '@/hooks/useInboxUnread';
import { useSession } from '@/hooks/useSession';
import { certificateHref } from '@/lib/certificateHref';
import { avatarSrcFromUser } from '@/lib/userAvatar';
import { fullNameFromUser, initialsFromUser } from '@/lib/userName';
import type { ModuleBadge } from '@/lib/moduleBadges';
import type { HomeDiaryStats as HomeDiaryStatsData } from '@/lib/diaryStats';
import { DIARY_MOODS, type DiaryMood } from '@/lib/types/diary';
import { ONBOARDING_PRACTICE_TIMES, labelFor } from '@/lib/onboarding';

type ProfileUser = NonNullable<ReturnType<typeof useSession>['session']>['user'];

type ProfileData = {
  diaryStats?: HomeDiaryStatsData;
  account?: {
    joinedAt: string | null;
    lastActiveAt: string | null;
  };
  onboarding: {
    completed: boolean;
    preferredResources: string[];
    practiceTime: string | null;
    concernDetails: string | null;
    goals: string | null;
  };
  activity: {
    lessonsCompleted: number;
    totalLessons: number;
    assessmentsCompleted: number;
    diaryEntries: number;
    recent: Array<{
      id: string;
      type: string;
      title: string;
      at: string;
    }>;
  };
  achievements: Array<{
    id: string;
    slug: string;
    title: string;
    earnedAt: string | null;
    badge?: ModuleBadge | null;
    certificateKey: string | null;
  }>;
  completionRecord?: Array<{
    id: string;
    kind: 'module' | 'chapter' | 'assessment';
    title: string;
    detail: string;
    completedAt: string;
    href: string;
    certificateKey: string | null;
  }>;
  access?: AccessData;
};

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'inbox', label: 'Inbox' },
  { id: 'journey', label: 'Journey' },
  { id: 'reflections', label: 'Reflections' },
  { id: 'access', label: 'Access' },
] as const;

type ProfileTab = (typeof TABS)[number]['id'];

function tabFromParam(value: string | null): ProfileTab {
  if (value === 'completed') return 'journey';
  return TABS.some((item) => item.id === value) ? (value as ProfileTab) : 'overview';
}

function formatWhen(value: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatJoined(value: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `Joined ${date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}`;
}

function formatActive(value: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86_400_000);
  if (days <= 0) return 'Active today';
  if (days === 1) return 'Active yesterday';
  if (days < 7) return `Active ${days} days ago`;
  if (days < 30) return `Active ${Math.floor(days / 7)} ${days < 14 ? 'week' : 'weeks'} ago`;
  return `Active ${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
}

function practiceLabel(id: string | null | undefined) {
  if (!id) return '';
  if (id === 'whenever') return 'Practices whenever possible';
  const label = labelFor(ONBOARDING_PRACTICE_TIMES, id);
  return label ? `Practices in the ${label.toLowerCase()}` : '';
}

function MetaItem({ icon, label }: { icon: IconSvgElement; label: string }) {
  return (
    <span className="flex items-center gap-1.5 text-sm text-muted">
      <HugeiconsIcon icon={icon} size={16} strokeWidth={1.5} />
      {label}
    </span>
  );
}

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-5">
      <div className="flex items-baseline justify-between gap-4">
        <Typography type="h5" weight="normal">
          {title}
        </Typography>
        {action}
      </div>
      {children}
    </section>
  );
}

type AccessModule = AccessData['modules'][number];

function moduleOrder(module: AccessModule) {
  if (module.completedAt) return 2;
  return module.lessonsDone > 0 ? 0 : 1;
}

function StatTile({
  label,
  value,
  detail,
  progress,
}: {
  label: string;
  value: number;
  detail?: string;
  progress?: number;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-default/25 p-4">
      <span className="text-xs text-muted">{label}</span>
      <div className="flex items-baseline gap-1.5">
        <span className="text-2xl tracking-tight tabular-nums">{value}</span>
        {detail ? <span className="text-xs text-muted">{detail}</span> : null}
      </div>
      {progress !== undefined ? (
        <span className="h-1 overflow-hidden rounded-full bg-default/60" aria-hidden>
          <span
            className="block h-full rounded-full bg-brand"
            style={{ width: `${Math.round(Math.min(1, progress) * 100)}%` }}
          />
        </span>
      ) : null}
    </div>
  );
}

function ProgressRing({ value }: { value: number }) {
  const radius = 16;
  const circumference = 2 * Math.PI * radius;
  return (
    <span className="relative grid size-11 shrink-0 place-items-center">
      <svg viewBox="0 0 40 40" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="20" cy="20" r={radius} fill="none" strokeWidth="3" className="stroke-default/60" />
        <circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          className="stroke-brand"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - Math.min(1, value))}
        />
      </svg>
      {value >= 1 ? (
        <HugeiconsIcon icon={Tick02Icon} size={14} strokeWidth={2} className="text-brand" />
      ) : (
        <span className="text-xs tabular-nums text-muted">{Math.round(value * 100)}%</span>
      )}
    </span>
  );
}

function ModuleRow({ module }: { module: AccessModule }) {
  const progress = module.lessonsTotal ? module.lessonsDone / module.lessonsTotal : module.completedAt ? 1 : 0;
  const action = module.completedAt ? 'Review' : module.lessonsDone > 0 ? 'Continue' : 'Start';
  const status = module.completedAt
    ? `Finished ${formatWhen(module.completedAt)}`
    : module.lessonsTotal
      ? `${module.lessonsDone} of ${module.lessonsTotal} chapters`
      : 'Not started';
  return (
    <li className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
      <ProgressRing value={progress} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium">{module.title}</span>
        <span className="truncate text-xs text-muted">{status}</span>
      </div>
      <Link
        href={`/modules/${module.slug}`}
        className={`${buttonVariants({ size: 'sm', variant: action === 'Continue' ? 'primary' : 'ghost' })} shrink-0 rounded-full`}
      >
        {action}
      </Link>
    </li>
  );
}

const MOOD_LABEL = new Map(DIARY_MOODS.map((mood) => [mood.value, mood.label]));

function JournalWeek({ stats }: { stats: HomeDiaryStatsData }) {
  const average = stats.averageMoodThisWeek;
  return (
    <Section
      title="Journal this week"
      action={
        <Link href="/journal" className="text-sm text-muted hover:text-foreground">
          Open journal
        </Link>
      }
    >
      <div className="flex flex-col gap-4 rounded-2xl bg-default/25 p-4">
        <div className="grid grid-cols-7 gap-1.5">
          {stats.week.map((day) => (
            <div key={day.date} className="flex flex-col items-center gap-1.5">
              <span className="flex h-16 w-full items-end overflow-hidden rounded-lg bg-background/70">
                {day.hasEntry ? (
                  <span
                    className="block w-full rounded-lg bg-brand/70"
                    style={{ height: `${((day.mood ?? 3) / 5) * 100}%` }}
                    title={day.mood ? MOOD_LABEL.get(day.mood) : 'Entry'}
                  />
                ) : null}
              </span>
              <span className="text-xs text-muted">{day.weekday.slice(0, 2)}</span>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span>
            {stats.entriesThisWeek === 0
              ? 'No entries yet this week.'
              : `${stats.entriesThisWeek} ${stats.entriesThisWeek === 1 ? 'entry' : 'entries'}${
                  average ? ` · mostly ${MOOD_LABEL.get(Math.round(average) as DiaryMood)?.toLowerCase()}` : ''
                }`}
          </span>
          {!stats.todayHasEntry ? (
            <Link href="/journal" className="font-medium text-brand hover:opacity-80">
              Write today
            </Link>
          ) : (
            <span>Written today</span>
          )}
        </div>
      </div>
    </Section>
  );
}

function ProfileView({ user }: { user: ProfileUser }) {
  const [data, setData] = useState<ProfileData | null>(null);
  const [error, setError] = useState('');
  const searchParams = useSearchParams();
  const router = useRouter();
  const tabParam = searchParams.get('tab');
  const tab = tabFromParam(tabParam);
  const threadParam = searchParams.get('thread');
  const journeyFilter = journeyFilterFromParam(
    tabParam === 'completed' ? 'learning' : searchParams.get('filter')
  );
  const inboxUnread = useInboxUnread();

  const setTab = (next: ProfileTab, options?: { thread?: string | null; filter?: JourneyFilter }) => {
    const params = new URLSearchParams();
    if (next !== 'overview') params.set('tab', next);
    if (options?.thread) params.set('thread', options.thread);
    if (options?.filter && options.filter !== 'all') params.set('filter', options.filter);
    const query = params.toString();
    router.replace(query ? `/profile?${query}` : '/profile', { scroll: false });
  };
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/user/profile', { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(typeof body.error === 'string' ? body.error : 'Could not load your profile.');
        }
        setData(body as ProfileData);
      })
      .catch((err) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Could not load your profile.');
      });
    return () => controller.abort();
  }, []);

  const onboarding = data?.onboarding;
  const focus =
    onboarding?.concernDetails
      ?.split(';')
      .map((item) => item.trim())
      .filter(Boolean) ?? [];
  const meta = [
    { icon: Calendar03Icon, label: formatJoined(data?.account?.joinedAt ?? null) },
    { icon: Clock01Icon, label: formatActive(data?.account?.lastActiveAt ?? null) },
    { icon: Sun03Icon, label: practiceLabel(onboarding?.practiceTime) },
  ].filter((item) => item.label);
  const completionRecord = (data?.completionRecord ?? []).filter((item) => item.kind !== 'assessment');
  const accessModules = data?.access?.modules ?? [];
  const openModules = accessModules
    .filter((module) => module.status !== 'locked')
    .sort((a, b) => moduleOrder(a) - moduleOrder(b));
  const modulesFinished = openModules.filter((module) => module.completedAt).length;
  const lockedCount = accessModules.length - openModules.length;
  const avatarSrc = avatarSrcFromUser(user);
  const name = fullNameFromUser(user, 'Your profile');

  return (
    <UserPageShell wide="75">
      {error ? (
        <Typography type="body-sm" className="text-danger">
          {error}
        </Typography>
      ) : null}

      {data ? (
        <div className="flex flex-col gap-12">
          <header className="flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-8">
            <span className="grid size-28 shrink-0 place-items-center overflow-hidden rounded-full bg-brand/10 text-2xl text-brand">
              {avatarSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarSrc} alt="" className="size-full object-cover" />
              ) : (
                initialsFromUser(user)
              )}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <div className="flex flex-col gap-1">
                <Typography type="h3" weight="normal">{name}</Typography>
                <Typography type="body-sm" color="muted">{user.email}</Typography>
              </div>
              {meta.length > 0 ? (
                <div className="flex flex-wrap gap-x-5 gap-y-1">
                  {meta.map((item) => (
                    <MetaItem key={item.label} icon={item.icon} label={item.label} />
                  ))}
                </div>
              ) : null}
              {focus.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {focus.map((item) => (
                    <span key={item} className="rounded-full bg-default/40 px-3 py-1 text-xs">
                      {item}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
            <Link
              href={onboarding?.completed ? '/settings?tab=profile' : '/onboarding'}
              className={`${buttonVariants({ size: 'sm', variant: onboarding?.completed ? 'outline' : 'primary' })} w-fit shrink-0 self-start rounded-full px-4 sm:self-center`}
            >
              {onboarding?.completed ? <HugeiconsIcon icon={PencilEdit02Icon} size={16} strokeWidth={1.5} /> : null}
              {onboarding?.completed ? 'Edit profile' : 'Complete onboarding'}
            </Link>
          </header>

          {onboarding?.goals ? (
            <p className="-mt-4 max-w-2xl text-sm leading-6 text-muted">
              <span className="text-foreground">Working on: </span>
              {onboarding.goals}
            </p>
          ) : null}

          <div role="tablist" aria-label="Profile" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
            {TABS.map((item) => {
              const selected = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setTab(item.id)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-sm transition-colors ${
                    selected ? 'bg-foreground text-background' : 'text-muted hover:bg-default/40 hover:text-foreground'
                  }`}
                >
                  {item.label}
                  {item.id === 'inbox' && inboxUnread > 0 ? (
                    <span
                      className={`rounded-full px-1.5 text-xs leading-4 tabular-nums ${
                        selected ? 'bg-background/20' : 'bg-brand/15 text-brand'
                      }`}
                    >
                      {inboxUnread}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div role="tabpanel">
            {tab === 'inbox' ? (
              <ProfileInbox
                initialThread={threadParam}
                onThreadChange={(thread) => {
                  if (thread !== threadParam) setTab('inbox', { thread });
                }}
              />
            ) : null}
            {tab === 'journey' ? (
              <ProfileJourney filter={journeyFilter} onFilterChange={(filter) => setTab('journey', { filter })} />
            ) : null}
            {tab === 'reflections' ? <ProfileReflections /> : null}
            {tab === 'overview' ? (
              <div className="flex flex-col gap-12">
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <StatTile
                    label="Chapters done"
                    value={data.activity.lessonsCompleted}
                    detail={data.activity.totalLessons ? `of ${data.activity.totalLessons}` : undefined}
                    progress={
                      data.activity.totalLessons
                        ? data.activity.lessonsCompleted / data.activity.totalLessons
                        : undefined
                    }
                  />
                  <StatTile
                    label="Modules finished"
                    value={modulesFinished}
                    detail={openModules.length ? `of ${openModules.length} open` : undefined}
                    progress={openModules.length ? modulesFinished / openModules.length : undefined}
                  />
                  <StatTile label="Certificates" value={data.achievements.length} detail="earned" />
                  <StatTile
                    label="Journal entries"
                    value={data.diaryStats?.totalEntries ?? data.activity.diaryEntries}
                    detail={
                      data.diaryStats?.streakDays
                        ? `${data.diaryStats.streakDays}-day streak`
                        : data.diaryStats?.entriesThisWeek
                          ? `${data.diaryStats.entriesThisWeek} this week`
                          : 'none this week'
                    }
                  />
                </div>

                <div className="grid gap-12 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-16">
                  <div className="flex min-w-0 flex-col gap-12">
                    <Section
                      title="Your modules"
                      action={
                        openModules.length > 4 ? (
                          <button
                            type="button"
                            onClick={() => setTab('access')}
                            className="text-sm text-muted hover:text-foreground"
                          >
                            See all {openModules.length}
                          </button>
                        ) : null
                      }
                    >
                      {openModules.length > 0 ? (
                        <ul className="flex flex-col divide-y divide-border">
                          {openModules.slice(0, 4).map((module) => (
                            <ModuleRow key={module.slug} module={module} />
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-muted">Your modules will show here once they load.</p>
                      )}
                      {lockedCount > 0 ? (
                        <Link
                          href="/settings?tab=billing&view=packages"
                          className="group flex items-center justify-between gap-3 rounded-2xl bg-default/25 px-4 py-3 text-sm transition-colors hover:bg-default/40"
                        >
                          <span>
                            {lockedCount} more {lockedCount === 1 ? 'module' : 'modules'} you can unlock
                          </span>
                          <HugeiconsIcon
                            icon={ArrowRight01Icon}
                            size={16}
                            strokeWidth={1.75}
                            className="text-muted transition-transform group-hover:translate-x-0.5"
                          />
                        </Link>
                      ) : null}
                    </Section>

                    <Section
                      title="Recently finished"
                      action={
                        completionRecord.length > 5 ? (
                          <button
                            type="button"
                            onClick={() => setTab('journey', { filter: 'learning' })}
                            className="text-sm text-muted hover:text-foreground"
                          >
                            See all {completionRecord.length}
                          </button>
                        ) : null
                      }
                    >
                      {completionRecord.length > 0 ? (
                        <ol className="relative flex flex-col gap-4 before:absolute before:top-2 before:bottom-2 before:left-[0.4375rem] before:w-px before:bg-border">
                          {completionRecord.slice(0, 5).map((item) => (
                            <li key={item.id} className="relative flex items-start gap-4 pl-0">
                              <span
                                className={`relative mt-1 grid size-3.5 shrink-0 place-items-center rounded-full ring-4 ring-background ${
                                  item.kind === 'module' ? 'bg-brand' : 'bg-default'
                                }`}
                                aria-hidden
                              />
                              <div className="flex min-w-0 flex-1 flex-col">
                                <Link href={item.href} className="truncate text-sm font-medium hover:underline">
                                  {item.title}
                                </Link>
                                <span className="truncate text-xs text-muted">
                                  {item.kind === 'module' ? 'Module finished' : item.detail}
                                </span>
                              </div>
                              <span className="shrink-0 pt-0.5 text-xs text-muted tabular-nums">
                                {formatWhen(item.completedAt)}
                              </span>
                            </li>
                          ))}
                        </ol>
                      ) : (
                        <p className="text-sm text-muted">Finished modules and chapters will show up here with dates.</p>
                      )}
                    </Section>
                  </div>

                  <div className="flex min-w-0 flex-col gap-12">
                    <Section
                      title="Certificates"
                      action={
                        data.achievements.length > 0 ? (
                          <Link href="/profile/certificates" className="text-sm text-muted hover:text-foreground">
                            See all {data.achievements.length}
                          </Link>
                        ) : null
                      }
                    >
                      {data.achievements.length > 0 ? (
                        <div className="grid grid-cols-3 gap-4">
                          {data.achievements.slice(0, 3).map((achievement) => (
                            <AchievementBadge
                              key={achievement.id}
                              compact
                              title={achievement.title}
                              earnedAt={achievement.earnedAt}
                              badge={achievement.badge}
                              href={achievement.certificateKey ? certificateHref(achievement.certificateKey) : undefined}
                            />
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-muted">Finish every chapter in a module to earn its certificate.</p>
                      )}
                    </Section>

                    {data.diaryStats ? <JournalWeek stats={data.diaryStats} /> : null}
                  </div>
                </div>
              </div>
            ) : null}

            {tab === 'access' ? (
              data.access ? <ProfileAccess access={data.access} /> : null
            ) : null}
          </div>
        </div>
      ) : (
        <div className="h-48 animate-pulse rounded-lg bg-default/30" />
      )}
    </UserPageShell>
  );
}

export default function ProfilePage() {
  const { session, loading, error } = useSession();

  if (loading) {
    return (
      <UserPageShell wide="75">
        <div className="h-64 animate-pulse rounded-lg bg-default/30" />
      </UserPageShell>
    );
  }

  if (!session) {
    return (
      <UserPageShell wide="75">
        <Typography type="body-sm">{error || 'Could not load your profile.'}</Typography>
      </UserPageShell>
    );
  }

  return (
    <Suspense fallback={null}>
      <ProfileView user={session.user} />
    </Suspense>
  );
}
