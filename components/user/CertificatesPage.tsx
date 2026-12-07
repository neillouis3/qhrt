'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, ArrowRight01Icon } from '@hugeicons/core-free-icons';
import UserPageShell from '@/components/layout/UserPageShell';
import { BadgeMedallion } from '@/components/user/AchievementBadge';
import { certificateHref } from '@/lib/certificateHref';
import { badgeGradient, type ModuleBadge } from '@/lib/moduleBadges';

type Achievement = {
  id: string;
  slug: string;
  title: string;
  earnedAt: string | null;
  badge?: ModuleBadge | null;
  certificateKey: string | null;
};

type Unearned = {
  id: string;
  slug: string;
  title: string;
  badge?: ModuleBadge | null;
  lessonsDone: number;
  lessonsTotal: number;
};

type CertificatesData = { achievements: Achievement[]; unearned: Unearned[] };

function earnedOn(value: string | null) {
  if (!value) return 'Course complete';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Course complete';
  return `Earned ${date.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}`;
}

function remainingLabel(module: Unearned) {
  const left = module.lessonsTotal - module.lessonsDone;
  if (module.lessonsDone === 0) return `${module.lessonsTotal} chapters to go`;
  return left === 1 ? '1 chapter to go' : `${left} chapters to go`;
}

function EarnedCard({ achievement }: { achievement: Achievement }) {
  const colors = badgeGradient(achievement.badge, achievement.title);
  const content = (
    <>
      <span
        className="relative grid h-44 place-items-center"
        style={{
          background: `radial-gradient(circle at 50% 55%, ${colors.from}33 0%, ${colors.to}14 38%, transparent 70%)`,
        }}
      >
        <BadgeMedallion
          title={achievement.title}
          badge={achievement.badge}
          className="size-32 transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105"
          iconSize={44}
        />
      </span>
      <span className="flex flex-col gap-1 px-5 pb-4">
        <span className="truncate text-sm font-medium">{achievement.title}</span>
        <span className="flex items-center justify-between gap-3">
          <span className="text-xs text-muted">{earnedOn(achievement.earnedAt)}</span>
          {achievement.certificateKey ? (
            <span className="flex shrink-0 items-center gap-0.5 text-xs text-muted transition-colors group-hover:text-foreground">
              View certificate
              <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={1.75} />
            </span>
          ) : null}
        </span>
      </span>
    </>
  );
  const className = 'group flex flex-col overflow-hidden rounded-2xl bg-default/25 transition-colors';

  return achievement.certificateKey ? (
    <Link href={certificateHref(achievement.certificateKey)} className={`${className} hover:bg-default/40`}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
}

function ProgressMedallion({ module }: { module: Unearned }) {
  const percent = module.lessonsTotal > 0 ? (module.lessonsDone / module.lessonsTotal) * 100 : 0;
  return (
    <span className="relative grid size-16 shrink-0 place-items-center">
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r="47" fill="none" strokeWidth="4" className="stroke-default/50" />
        {percent > 0 ? (
          <circle
            cx="50"
            cy="50"
            r="47"
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={`${percent} 100`}
            className="stroke-brand"
          />
        ) : null}
      </svg>
      <BadgeMedallion title={module.title} badge={module.badge} className="size-12" iconSize={20} muted />
    </span>
  );
}

function UnearnedCard({ module }: { module: Unearned }) {
  return (
    <Link
      href={`/modules/${module.slug}`}
      className="group flex items-center gap-4 rounded-2xl bg-default/25 px-4 py-4 transition-colors hover:bg-default/40"
    >
      <ProgressMedallion module={module} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-sm font-medium">{module.title}</span>
        <span className="text-xs text-muted tabular-nums">
          {module.lessonsDone} of {module.lessonsTotal} chapters · {remainingLabel(module)}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-0.5 text-xs text-muted transition-colors group-hover:text-foreground">
        {module.lessonsDone > 0 ? 'Continue' : 'Start'}
        <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={1.75} />
      </span>
    </Link>
  );
}

function Collection({ data }: { data: CertificatesData }) {
  const all = [
    ...data.achievements.map((item) => ({ id: item.id, title: item.title, badge: item.badge, earned: true })),
    ...data.unearned.map((item) => ({ id: item.id, title: item.title, badge: item.badge, earned: false })),
  ];
  if (all.length === 0) return null;
  return (
    <div className="flex items-center gap-1.5" aria-hidden>
      {all.map((item) => {
        const colors = badgeGradient(item.badge, item.title);
        return (
          <span
            key={item.id}
            className={`h-1.5 w-6 rounded-full ${item.earned ? '' : 'bg-default/60'}`}
            style={item.earned ? { background: `linear-gradient(90deg, ${colors.from}, ${colors.to})` } : undefined}
          />
        );
      })}
    </div>
  );
}

export default function CertificatesPage() {
  const [data, setData] = useState<CertificatesData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/user/profile', { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(typeof body.error === 'string' ? body.error : 'Could not load your certificates.');
        }
        setData({
          achievements: Array.isArray(body.achievements) ? body.achievements : [],
          unearned: Array.isArray(body.unearned) ? body.unearned : [],
        });
      })
      .catch((err) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Could not load your certificates.');
      });
    return () => controller.abort();
  }, []);

  const earnedCount = data?.achievements.length ?? 0;
  const totalCount = earnedCount + (data?.unearned.length ?? 0);
  const unearned = [...(data?.unearned ?? [])].sort((a, b) => {
    const share = (item: Unearned) => (item.lessonsTotal > 0 ? item.lessonsDone / item.lessonsTotal : 0);
    return share(b) - share(a);
  });

  return (
    <UserPageShell wide="75">
      <div className="flex flex-col gap-12">
        <div className="flex flex-col gap-6">
          <Link
            href="/profile"
            className="flex w-fit items-center gap-1 text-sm text-muted transition-opacity hover:opacity-60"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} size={18} strokeWidth={1.5} />
            Profile
          </Link>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1.5">
              <Typography type="h3" weight="normal">
                Certificates
              </Typography>
              <Typography type="body-sm" color="muted">
                {!data
                  ? 'Your finished modules and the ones still ahead.'
                  : earnedCount === 0
                    ? 'Finish every chapter in a module to earn its certificate.'
                    : `${earnedCount} of ${totalCount} earned`}
              </Typography>
            </div>
            {data ? <Collection data={data} /> : null}
          </div>
        </div>

        {error ? (
          <Typography type="body-sm" className="text-danger">
            {error}
          </Typography>
        ) : null}

        {!data && !error ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="flex flex-col overflow-hidden rounded-2xl bg-default/25">
                <div className="grid h-44 place-items-center">
                  <div className="size-24 animate-pulse rounded-full bg-default/40" />
                </div>
                <div className="flex flex-col gap-2 px-5 pb-4">
                  <div className="h-4 w-40 animate-pulse rounded bg-default/30" />
                  <div className="h-3 w-28 animate-pulse rounded bg-default/30" />
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {data && earnedCount > 0 ? (
          <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.achievements.map((achievement) => (
              <EarnedCard key={achievement.id} achievement={achievement} />
            ))}
          </section>
        ) : null}

        {unearned.length > 0 ? (
          <section className="flex flex-col gap-4">
            <Typography type="h5" weight="normal">
              Still to earn
            </Typography>
            <div className="grid gap-3 md:grid-cols-2">
              {unearned.map((module) => (
                <UnearnedCard key={module.id} module={module} />
              ))}
            </div>
          </section>
        ) : null}

        {data && totalCount === 0 ? (
          <Link href="/lessons" className="w-fit text-sm text-brand hover:opacity-70">
            Go to modules
          </Link>
        ) : null}
      </div>
    </UserPageShell>
  );
}
