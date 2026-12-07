'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import { Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  BedIcon,
  BicepsFlexedIcon,
  BookOpen01Icon,
  BrainIcon,
  HeartIcon,
  Leaf01Icon,
  MoonIcon,
  StarIcon,
  Sun01Icon,
} from '@hugeicons/core-free-icons';
import {
  BADGE_ICON_SCALE,
  badgeGradient,
  badgeIconScaleOf,
  badgeShapeOf,
  type BadgePreset,
  type BadgeShape,
  type ModuleBadge,
} from '@/lib/moduleBadges';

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
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

const PRESET_ICONS = {
  star: StarIcon,
  'sleep-bed': BedIcon,
  'body-arm': BicepsFlexedIcon,
  heart: HeartIcon,
  leaf: Leaf01Icon,
  sun: Sun01Icon,
  moon: MoonIcon,
  book: BookOpen01Icon,
  mind: BrainIcon,
} as const;

const SHAPE_PATHS: Record<Exclude<BadgeShape, 'circle'>, string> = {
  star: 'M0.5000 0.0000L0.6528 0.2897L0.9755 0.3455L0.7473 0.5803L0.7939 0.9045L0.5000 0.7600L0.2061 0.9045L0.2527 0.5803L0.0245 0.3455L0.3472 0.2897Z',
  stamp:
    'M0.5000 0.0000L0.5703 0.1012L0.6710 0.0302L0.7025 0.1493L0.8214 0.1170L0.8102 0.2397L0.9330 0.2500L0.8806 0.3615L0.9924 0.4132L0.9050 0.5000L0.9924 0.5868L0.8806 0.6385L0.9330 0.7500L0.8102 0.7603L0.8214 0.8830L0.7025 0.8507L0.6710 0.9698L0.5703 0.8988L0.5000 1.0000L0.4297 0.8988L0.3290 0.9698L0.2975 0.8507L0.1786 0.8830L0.1898 0.7603L0.0670 0.7500L0.1194 0.6385L0.0076 0.5868L0.0950 0.5000L0.0076 0.4132L0.1194 0.3615L0.0670 0.2500L0.1898 0.2397L0.1786 0.1170L0.2975 0.1493L0.3290 0.0302L0.4297 0.1012Z',
};

function ShapePath({ shape }: { shape: BadgeShape }) {
  if (shape === 'circle') return <circle cx="0.5" cy="0.5" r="0.5" />;
  if (shape === 'star') {
    return (
      <g transform="translate(0.5 0.5) scale(1.14) translate(-0.5 -0.5)">
        <path d={SHAPE_PATHS.star} />
      </g>
    );
  }
  return <path d={SHAPE_PATHS.stamp} />;
}

export function BadgePresetIcon({ preset, size = 18 }: { preset: BadgePreset; size?: number }) {
  return <HugeiconsIcon icon={PRESET_ICONS[preset]} size={size} strokeWidth={1.75} />;
}

export function BadgeMedallion({
  title,
  badge,
  className = 'size-16',
  iconSize = 26,
  muted = false,
  blank = false,
  shadow = true,
}: {
  title: string;
  badge?: ModuleBadge | null;
  className?: string;
  iconSize?: number;
  muted?: boolean;
  blank?: boolean;
  shadow?: boolean;
}) {
  const paintId = `badge-fill-${useId().replace(/:/g, '')}`;
  const clipId = `badge-clip-${useId().replace(/:/g, '')}`;
  const preset = badge?.preset ?? 'star';
  const imageUrl = badge?.imageUrl ?? null;
  const shape = badgeShapeOf(badge?.shape);
  const colors = badgeGradient(badge, title);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(imageUrl) && failedUrl !== imageUrl;
  const markScale = BADGE_ICON_SCALE[badgeIconScaleOf(badge?.iconScale)];
  const drawnIcon = Math.round(iconSize * markScale);

  return (
    <span className={`relative grid shrink-0 place-items-center ${className}`} aria-hidden>
      <span
        className={
          muted || !shadow
            ? 'relative grid size-full place-items-center'
            : 'relative grid size-[72%] place-items-center [filter:drop-shadow(0_6px_8px_rgba(0,0,0,0.28))]'
        }
      >
        <svg viewBox="0 0 1 1" className="absolute inset-0 size-full overflow-visible" aria-hidden>
          <defs>
            <linearGradient id={paintId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={colors.from} />
              <stop offset="100%" stopColor={colors.to} />
            </linearGradient>
            <clipPath id={clipId} clipPathUnits="objectBoundingBox">
              <ShapePath shape={shape} />
            </clipPath>
          </defs>
          <g fill={muted ? 'currentColor' : `url(#${paintId})`} className={muted ? 'text-foreground/15' : undefined}>
            <ShapePath shape={shape} />
          </g>
          {blank || !showImage ? null : (
            <image
              href={imageUrl ?? undefined}
              x="0"
              y="0"
              width="1"
              height="1"
              preserveAspectRatio="xMidYMid meet"
              clipPath={`url(#${clipId})`}
              opacity={muted ? 0.4 : 1}
              onError={() => setFailedUrl(imageUrl)}
            />
          )}
        </svg>
        {blank || showImage ? null : (
          <span className={`relative z-[1] ${muted ? 'text-muted' : 'text-white'}`}>
            <HugeiconsIcon icon={PRESET_ICONS[preset]} size={drawnIcon} strokeWidth={1.75} />
          </span>
        )}
      </span>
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
  const mark = (
    <BadgeMedallion
      title={title}
      badge={badge}
      className={`${seal ? 'size-28' : compact ? 'size-20' : 'size-24'} ${
        seal ? '' : 'transition-transform group-hover:scale-105'
      }`}
      iconSize={seal ? 48 : compact ? 30 : 36}
    />
  );

  if (seal) return mark;

  const content = (
    <>
      {mark}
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
