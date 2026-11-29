'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, ArrowRight01Icon } from '@hugeicons/core-free-icons';
import UserPageShell, { PageHeader } from '@/components/layout/UserPageShell';
import { BadgeMedallion } from '@/components/user/AchievementBadge';
import { certificateHref } from '@/lib/certificateHref';
import type { ModuleBadge } from '@/lib/moduleBadges';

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

function EarnedRow({ achievement }: { achievement: Achievement }) {
  const content = (
    <>
      <BadgeMedallion
        title={achievement.title}
        badge={achievement.badge}
        className="size-16 transition-transform group-hover:scale-105"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-base leading-6">{achievement.title}</span>
        <span className="text-sm text-muted">{earnedOn(achievement.earnedAt)}</span>
      </span>
      {achievement.certificateKey ? (
        <span className="flex shrink-0 items-center gap-1 text-sm text-muted transition-colors group-hover:text-foreground">
          View
          <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={1.5} />
        </span>
      ) : null}
    </>
  );
  const className = 'group -mx-3 flex items-center gap-4 rounded-2xl px-3 py-3 transition-colors';

  return achievement.certificateKey ? (
    <Link href={certificateHref(achievement.certificateKey)} className={`${className} hover:bg-default/30`}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
}

function UnearnedRow({ module }: { module: Unearned }) {
  const percent = module.lessonsTotal > 0 ? Math.round((module.lessonsDone / module.lessonsTotal) * 100) : 0;
  return (
    <Link
      href={`/modules/${module.slug}`}
      className="group -mx-3 flex items-center gap-4 rounded-2xl px-3 py-3 transition-colors hover:bg-default/30"
    >
      <BadgeMedallion title={module.title} badge={module.badge} className="size-12" iconSize={20} muted />
      <span className="flex min-w-0 flex-1 flex-col gap-2">
        <span className="flex items-baseline justify-between gap-3">
          <span className="truncate text-sm">{module.title}</span>
          <span className="shrink-0 text-xs text-muted tabular-nums">
            {module.lessonsDone}/{module.lessonsTotal} chapters
          </span>
        </span>
        <span className="h-1 overflow-hidden rounded-full bg-default/50">
          <span className="block h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
        </span>
      </span>
    </Link>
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
          <PageHeader
            title="Certificates"
            subtitle={
              data && earnedCount === 0
                ? 'Finish every chapter in a module to earn its certificate.'
                : undefined
            }
          />
        </div>

        {error ? (
          <Typography type="body-sm" className="text-danger">
            {error}
          </Typography>
        ) : null}

        {!data && !error ? (
          <div className="grid gap-x-12 gap-y-2 md:grid-cols-2">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="flex items-center gap-4 py-3">
                <div className="size-16 animate-pulse rounded-full bg-default/30" />
                <div className="flex flex-1 flex-col gap-2">
                  <div className="h-4 w-40 animate-pulse rounded bg-default/30" />
                  <div className="h-3 w-28 animate-pulse rounded bg-default/30" />
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {data && earnedCount > 0 ? (
          <section className="grid gap-x-12 gap-y-2 md:grid-cols-2">
            {data.achievements.map((achievement) => (
              <EarnedRow key={achievement.id} achievement={achievement} />
            ))}
          </section>
        ) : null}

        {data && data.unearned.length > 0 ? (
          <section className="flex flex-col gap-4">
            <Typography type="h5" weight="normal">
              Still to earn
            </Typography>
            <div className="grid gap-x-12 gap-y-1 md:grid-cols-2">
              {data.unearned.map((module) => (
                <UnearnedRow key={module.id} module={module} />
              ))}
            </div>
          </section>
        ) : null}

        {data && earnedCount === 0 && data.unearned.length === 0 ? (
          <Link href="/lessons" className="w-fit text-sm text-brand hover:opacity-70">
            Go to modules
          </Link>
        ) : null}
      </div>
    </UserPageShell>
  );
}
