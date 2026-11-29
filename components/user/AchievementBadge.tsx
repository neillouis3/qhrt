'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { BedIcon, BicepsFlexedIcon, StarIcon } from '@hugeicons/core-free-icons';
import type { BadgePreset, ModuleBadge } from '@/lib/moduleBadges';

type AchievementBadgeProps = {
  title: string;
  href?: string;
  earnedAt?: string | null;
  compact?: boolean;
  /** Circle only, for the certificate document. */
  seal?: boolean;
  badge?: ModuleBadge | null;
};

function earnedDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

type Medallion = { from: string; to: string };

const DEFAULT_MEDALLION: Medallion = { from: '#c297ff', to: '#f778ba' };

const MEDALLIONS: readonly Medallion[] = [
  { from: '#c297ff', to: '#f778ba' },
  { from: '#58a6ff', to: '#3fb950' },
  { from: '#e3b341', to: '#f85149' },
  { from: '#79c0ff', to: '#a371f7' },
];

const PRESET_MEDALLIONS: Record<Exclude<BadgePreset, 'star'>, Medallion> = {
  'sleep-bed': { from: '#58a6ff', to: '#a371f7' },
  'body-arm': { from: '#3fb950', to: '#d4a72c' },
};

function medallionFor(title: string, preset: BadgePreset): Medallion {
  if (preset !== 'star') return PRESET_MEDALLIONS[preset];
  const index = [...title].reduce((total, character) => total + character.charCodeAt(0), 0);
  return MEDALLIONS[index % MEDALLIONS.length] ?? DEFAULT_MEDALLION;
}

function medallionFill(medallion: Medallion) {
  return `linear-gradient(135deg, ${medallion.from} 0%, ${medallion.to} 100%)`;
}

const PRESET_ICONS = {
  star: StarIcon,
  'sleep-bed': BedIcon,
  'body-arm': BicepsFlexedIcon,
} as const;

export function BadgeMedallion({
  title,
  badge,
  className = 'size-16',
  iconSize = 26,
  muted = false,
}: {
  title: string;
  badge?: ModuleBadge | null;
  className?: string;
  iconSize?: number;
  muted?: boolean;
}) {
  const preset = badge?.preset ?? 'star';
  const imageUrl = badge?.imageUrl ?? null;
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(imageUrl) && failedUrl !== imageUrl;

  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full ${
        muted ? 'bg-default/50 text-muted' : 'text-white shadow-[0_8px_24px_-12px_rgba(0,0,0,0.45)]'
      } ${className}`}
      style={muted ? undefined : { background: medallionFill(medallionFor(title, preset)) }}
      aria-hidden
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl ?? undefined}
          alt=""
          className={`size-full object-contain ${muted ? 'opacity-40 grayscale' : ''}`}
          draggable={false}
          onError={() => setFailedUrl(imageUrl)}
        />
      ) : (
        <HugeiconsIcon icon={PRESET_ICONS[preset]} size={iconSize} strokeWidth={1.75} />
      )}
    </span>
  );
}

export default function AchievementBadge({
  title,
  href,
  earnedAt,
  compact = false,
  seal = false,
  badge,
}: AchievementBadgeProps) {
  const date = earnedDate(earnedAt);
  const preset = badge?.preset ?? 'star';
  const imageUrl = badge?.imageUrl ?? null;
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const medallion = medallionFor(title, preset);
  const showImage = Boolean(imageUrl) && failedUrl !== imageUrl;

  const sealMark = (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full text-white shadow-[0_8px_24px_-12px_rgba(0,0,0,0.45)] ${
        seal ? 'size-28' : compact ? 'size-20' : 'size-24'
      } ${seal ? '' : 'transition-transform group-hover:scale-105'}`}
      style={{ background: medallionFill(medallion) }}
      aria-hidden
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl ?? undefined}
          alt=""
          className="size-full object-contain"
          draggable={false}
          onError={() => setFailedUrl(imageUrl)}
        />
      ) : (
        <HugeiconsIcon
          icon={PRESET_ICONS[preset]}
          size={seal ? 48 : compact ? 30 : 36}
          strokeWidth={1.75}
        />
      )}
    </span>
  );

  if (seal) return sealMark;

  const content = (
    <>
      {sealMark}
      <span className="flex min-w-0 flex-col items-center gap-1 text-center">
        <Typography
          type="body-sm"
          weight="medium"
          className={`max-w-36 leading-5 ${compact ? '' : 'flex min-h-10 items-center justify-center text-center'}`}
        >
          {title}
        </Typography>
        <Typography type="body-xs" color="muted">
          {date ? `Earned ${date}` : 'Course complete'}
        </Typography>
      </span>
    </>
  );

  const className = `group flex flex-col items-center gap-3 rounded-xl px-2 py-2 transition-transform hover:-translate-y-0.5 ${
    compact ? 'w-fit' : 'w-full'
  }`;

  return href ? (
    <Link href={href} className={className} aria-label={`${title} achievement badge`}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
}
