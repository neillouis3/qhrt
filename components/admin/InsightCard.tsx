'use client';

import type { ReactNode } from 'react';
import { Typography } from '@heroui/react';
import { surfaceClass } from '@/components/ui/AppCard';

export type InsightTone = 'meadow' | 'mist' | 'bloom' | 'dusk';

export function InsightSpark({ values, className }: { values: number[]; className?: string }) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const width = 120;
  const height = 44;
  const span = max - min || 1;
  const points = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * width;
      const y = height - ((value - min) / span) * height;
      return `${x},${y}`;
    })
    .join(' ');
  const area = `0,${height} ${points} ${width},${height}`;
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={`h-11 w-[7.5rem] ${className ?? 'text-foreground'}`}
      aria-hidden
    >
      <polygon points={area} fill="currentColor" opacity="0.12" />
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

function KpiCard({
  label,
  value,
  footnote,
  icon,
  active,
  onPress,
}: {
  label: string;
  value: string | number;
  footnote?: ReactNode;
  icon?: ReactNode;
  active?: boolean;
  onPress?: () => void;
}) {
  const className = `${surfaceClass} flex w-full flex-col gap-3 p-4 text-left transition-colors ${
    active ? 'bg-default/50' : onPress ? 'hover:bg-default/40' : ''
  }`;
  const inner = (
    <>
      <div className="flex items-center justify-between gap-3">
        <Typography type="body-sm" color="muted">
          {label}
        </Typography>
        {icon ? (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-background text-muted">
            {icon}
          </span>
        ) : null}
      </div>
      <Typography type="h3" weight="normal">
        {value}
      </Typography>
      {footnote ? <div className="text-xs leading-5 text-muted">{footnote}</div> : null}
    </>
  );
  if (!onPress) {
    return <div className={className}>{inner}</div>;
  }
  return (
    <button type="button" onClick={onPress} className={className}>
      {inner}
    </button>
  );
}

function footnoteNode(extra?: ReactNode, hint?: string) {
  if (extra) return extra;
  if (hint) return hint;
  return null;
}

export function InsightCard({
  label,
  value,
  hint,
  extra,
  icon,
  active,
  onPress,
}: {
  tone: InsightTone;
  label: string;
  value: string | number;
  hint?: string;
  extra?: ReactNode;
  icon?: ReactNode;
  spark?: number[];
  active?: boolean;
  onPress?: () => void;
}) {
  return (
    <KpiCard
      label={label}
      value={value}
      footnote={footnoteNode(extra, hint)}
      icon={icon}
      active={active}
      onPress={onPress}
    />
  );
}

export function AdminStatTile({
  label,
  value,
  hint,
  extra,
  icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  extra?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <KpiCard label={label} value={value} footnote={footnoteNode(extra, hint)} icon={icon} />
  );
}
