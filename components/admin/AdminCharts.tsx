'use client';

import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Typography } from '@heroui/react';
import { formatDay, formatDayLong, parseDay } from '@/components/admin/adminAnalytics';

type TooltipPosition = { x: number; y: number };
type TooltipContent = { label: string; value: string | number; date: string };

function ChartTooltip({
  position,
  content,
}: {
  position: TooltipPosition | null;
  content: TooltipContent | null;
}) {
  if (!position || !content) return null;

  return createPortal(
    <div
      className="pointer-events-none fixed z-[9999] rounded-lg bg-default/90 px-3 py-2"
      style={{
        left: position.x,
        top: position.y - 50,
        transform: 'translateX(-50%)',
      }}
    >
      <p className="text-sm">
        {content.value} {content.label}
      </p>
      <p className="text-xs text-muted">{content.date}</p>
    </div>,
    document.body
  );
}

function integerTicks(max: number): number[] {
  const top = Math.max(Math.ceil(max), 1);
  if (top <= 1) return [1, 0];
  if (top === 2) return [2, 1, 0];
  const ticks = [top, Math.round((top * 2) / 3), Math.round(top / 3), 0];
  return ticks.filter((value, index, all) => all.indexOf(value) === index);
}

function xTickIndexes(length: number): number[] {
  if (length <= 7) return Array.from({ length }, (_, i) => i);
  const ticks = new Set<number>([0, length - 1]);
  for (let k = 1; k <= 3; k++) {
    ticks.add(Math.round((k / 4) * (length - 1)));
  }
  return [...ticks].sort((a, b) => a - b);
}

function chartXLabels(data: Array<{ date: string }>, length: number) {
  const labels: Array<{ index: number; date: string; count: number }> = [];
  for (const index of xTickIndexes(length)) {
    const point = data[index];
    if (point === undefined) continue;
    labels.push({ index, date: point.date, count: length });
  }
  return labels;
}

function AxisChart({
  height,
  yTicks,
  yMin = 0,
  yMax,
  xLabels,
  yFormat = (n) => String(n),
  children,
}: {
  height: number;
  yTicks: number[];
  yMin?: number;
  yMax: number;
  xLabels: Array<{ index: number; date: string; count: number }>;
  yFormat?: (n: number) => string;
  children: ReactNode;
}) {
  const plotTop = 16;
  const span = yMax - yMin || 1;
  const yOf = (value: number) => plotTop + (1 - (value - yMin) / span) * (height - plotTop);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex gap-2">
        <div className="relative w-8 shrink-0" style={{ height }}>
          {yTicks.map((tick) => (
            <span
              key={tick}
              className="absolute right-0 -translate-y-1/2 text-[11px] leading-none text-muted"
              style={{ top: yOf(tick) }}
            >
              {yFormat(tick)}
            </span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1" style={{ height }}>
          {children}
        </div>
      </div>
      <div className="flex gap-2">
        <div className="w-8 shrink-0" />
        <div className="relative h-5 min-w-0 flex-1">
          {xLabels.map(({ index, date, count }) => {
            const isFirst = index === 0;
            const isLast = index === count - 1;
            return (
              <span
                key={`${date}-${index}`}
                className={`absolute top-0 whitespace-nowrap text-[11px] leading-none text-muted ${
                  isFirst ? '' : isLast ? '-translate-x-full' : '-translate-x-1/2'
                }`}
                style={{ left: `${((index + 0.5) / count) * 100}%` }}
              >
                {formatDay(date)}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function BarChart({
  data,
  height = 180,
  barColor = 'text-emerald-600 dark:text-emerald-400',
  label,
}: {
  data: Array<{ date: string; count: number }>;
  height?: number;
  barColor?: string;
  label: string;
}) {
  const [tooltip, setTooltip] = useState<{ pos: TooltipPosition; content: TooltipContent } | null>(null);
  const maxCount = Math.max(...data.map((d) => d.count), 1);
  const ticks = integerTicks(maxCount);
  const plotTop = 16;
  const usable = height - plotTop;
  const fixedWidth = 600;
  const slotWidth = fixedWidth / Math.max(data.length, 1);
  const barWidth = Math.max(slotWidth * 0.55, 3);
  const barOffset = (slotWidth - barWidth) / 2;
  const yMax = Math.max(maxCount, ticks[0] ?? 1);

  return (
    <AxisChart height={height} yTicks={ticks} yMax={yMax} xLabels={chartXLabels(data, data.length)}>
      <ChartTooltip position={tooltip?.pos ?? null} content={tooltip?.content ?? null} />
      <svg
        viewBox={`0 0 ${fixedWidth} ${height}`}
        className={`h-full w-full ${barColor}`}
        preserveAspectRatio="none"
      >
        {ticks.map((tick) => {
          const y = plotTop + (1 - tick / yMax) * usable;
          return (
            <line
              key={tick}
              x1={0}
              y1={y}
              x2={fixedWidth}
              y2={y}
              stroke="currentColor"
              className="text-muted/25"
              strokeWidth="1"
              strokeDasharray={tick === 0 ? '0' : '3 3'}
            />
          );
        })}
        {data.map((d, i) => {
          const barHeight = (d.count / yMax) * usable;
          const slotX = i * slotWidth;
          const active = tooltip?.content.date === formatDayLong(d.date);
          return (
            <g key={d.date}>
              <rect
                x={slotX + barOffset}
                y={height - barHeight}
                width={barWidth}
                height={Math.max(barHeight, 0)}
                className="fill-current"
                rx={3}
                opacity={tooltip && !active ? 0.28 : 0.92}
              />
              <rect
                x={slotX}
                y={0}
                width={slotWidth}
                height={height}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={(e) => {
                  setTooltip({
                    pos: { x: e.clientX, y: e.clientY },
                    content: {
                      label,
                      value: d.count,
                      date: formatDayLong(d.date),
                    },
                  });
                }}
                onMouseMove={(e) => {
                  setTooltip((prev) => (prev ? { ...prev, pos: { x: e.clientX, y: e.clientY } } : null));
                }}
                onMouseLeave={() => setTooltip(null)}
              />
            </g>
          );
        })}
      </svg>
      {data.map((d, i) =>
        d.count > 0 ? (
          <span
            key={`value-${d.date}`}
            className="pointer-events-none absolute -translate-x-1/2 text-[11px] leading-none text-muted"
            style={{
              left: `${((i + 0.5) / data.length) * 100}%`,
              top: plotTop + (1 - d.count / yMax) * usable - 12,
            }}
          >
            {d.count}
          </span>
        ) : null
      )}
    </AxisChart>
  );
}

export function LineChart({
  data,
  height = 180,
}: {
  data: Array<{ date: string; value: number | null }>;
  height?: number;
}) {
  const [tooltip, setTooltip] = useState<{ pos: TooltipPosition; content: TooltipContent } | null>(null);
  const validData = data.filter((d) => d.value != null) as Array<{ date: string; value: number }>;
  if (validData.length < 2) {
    return (
      <div className="flex items-center justify-center" style={{ minHeight: height }}>
        <Typography type="body-sm" color="muted">
          Not enough data to display
        </Typography>
      </div>
    );
  }

  const values = validData.map((d) => d.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const yMin = minVal === maxVal ? Math.max(0, minVal - 1) : minVal;
  const yMax = minVal === maxVal ? minVal + 1 : maxVal;
  const range = yMax - yMin || 1;
  const mid = yMin + range / 2;
  const ticks = [yMax, mid, yMin].filter((value, index, all) => all.indexOf(value) === index);
  const plotTop = 16;
  const usable = height - plotTop;
  const chartWidth = 600;
  const yFormat = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
  const yOf = (value: number) => plotTop + (1 - (value - yMin) / range) * usable;
  const xOf = (i: number) => (i / Math.max(validData.length - 1, 1)) * chartWidth;
  const points = validData.map((d, i) => `${xOf(i)},${yOf(d.value)}`).join(' ');
  const area = `0,${height} ${points} ${chartWidth},${height}`;

  return (
    <AxisChart
      height={height}
      yTicks={ticks}
      yMin={yMin}
      yMax={yMax}
      yFormat={yFormat}
      xLabels={chartXLabels(validData, validData.length)}
    >
      <ChartTooltip position={tooltip?.pos ?? null} content={tooltip?.content ?? null} />
      <svg
        viewBox={`0 0 ${chartWidth} ${height}`}
        className="h-full w-full text-rose-500 dark:text-rose-400"
        preserveAspectRatio="none"
      >
        {ticks.map((tick) => (
          <line
            key={tick}
            x1={0}
            y1={yOf(tick)}
            x2={chartWidth}
            y2={yOf(tick)}
            stroke="currentColor"
            className="text-muted/25"
            strokeWidth="1"
            strokeDasharray={tick === yMin ? '0' : '3 3'}
          />
        ))}
        <polygon points={area} className="fill-current opacity-20" />
        <polyline
          points={points}
          fill="none"
          className="stroke-current"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        {validData.map((d, i) => (
          <g key={d.date}>
            <circle cx={xOf(i)} cy={yOf(d.value)} r="3.5" className="fill-current" />
            <rect
              x={xOf(i) - chartWidth / Math.max(validData.length, 1) / 2}
              y={0}
              width={chartWidth / Math.max(validData.length, 1)}
              height={height}
              fill="transparent"
              className="cursor-crosshair"
              onMouseEnter={(e) => {
                setTooltip({
                  pos: { x: e.clientX, y: e.clientY },
                  content: { label: 'mood', value: yFormat(d.value), date: formatDayLong(d.date) },
                });
              }}
              onMouseMove={(e) => {
                setTooltip((prev) => (prev ? { ...prev, pos: { x: e.clientX, y: e.clientY } } : null));
              }}
              onMouseLeave={() => setTooltip(null)}
            />
          </g>
        ))}
      </svg>
    </AxisChart>
  );
}

export function GroupedWeekdayBars({
  primary,
  secondary,
  primaryLabel,
  secondaryLabel,
}: {
  primary: Array<{ date: string; count: number }>;
  secondary: Array<{ date: string; count: number }>;
  primaryLabel: string;
  secondaryLabel: string;
}) {
  const dates = [
    ...new Set([...primary.slice(-7).map((row) => row.date), ...secondary.slice(-7).map((row) => row.date)]),
  ]
    .sort()
    .slice(-7);
  const primaryByDate = new Map(primary.map((row) => [row.date, row.count]));
  const secondaryByDate = new Map(secondary.map((row) => [row.date, row.count]));
  const days = dates.map((date) => ({ date, count: primaryByDate.get(date) ?? 0 }));
  const max = Math.max(
    1,
    ...days.map((row) => Math.max(row.count, secondaryByDate.get(row.date) ?? 0))
  );

  if (days.length === 0) {
    return (
      <Typography type="body-sm" color="muted" className="py-12 text-center">
        Activity shows up once people start using the product.
      </Typography>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex h-40 items-end gap-2">
        {days.map((row) => {
          const other = secondaryByDate.get(row.date) ?? 0;
          const left = Math.max(6, (row.count / max) * 100);
          const right = Math.max(6, (other / max) * 100);
          const weekday = parseDay(row.date).toLocaleDateString('en', { weekday: 'narrow' });
          return (
            <div key={row.date} className="flex min-w-0 flex-1 flex-col items-center gap-2">
              <div className="flex h-36 w-full items-end justify-center gap-0.5">
                <div
                  className="w-[42%] rounded-t-md bg-foreground/80"
                  style={{ height: `${left}%` }}
                  title={`${primaryLabel}: ${row.count}`}
                />
                <div
                  className="w-[42%] rounded-t-md bg-foreground/30"
                  style={{ height: `${right}%` }}
                  title={`${secondaryLabel}: ${other}`}
                />
              </div>
              <span className="text-[11px] leading-none text-muted">{weekday}</span>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <span className="flex items-center gap-2 text-xs text-muted">
          <span className="size-2 rounded-sm bg-foreground/80" aria-hidden />
          {primaryLabel}
        </span>
        <span className="flex items-center gap-2 text-xs text-muted">
          <span className="size-2 rounded-sm bg-foreground/30" aria-hidden />
          {secondaryLabel}
        </span>
      </div>
    </div>
  );
}

export function RatingDistribution({
  distribution,
  total,
}: {
  distribution: Record<number, number>;
  total: number;
}) {
  const maxCount = Math.max(...Object.values(distribution), 1);

  return (
    <div className="space-y-2">
      {[5, 4, 3, 2, 1].map((star) => {
        const count = distribution[star] ?? 0;
        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
        const barWidth = Math.round((count / maxCount) * 100);

        return (
          <div key={star} className="flex items-center gap-3">
            <span className="w-6 text-right text-sm text-muted">{star}</span>
            <svg width="20" height="20" className="flex-shrink-0">
              <path
                d="M10 1l2.39 4.84 5.34.78-3.87 3.77.91 5.32L10 13.47l-4.77 2.51.91-5.32L2.27 6.68l5.34-.78L10 1z"
                className="fill-amber-400"
              />
            </svg>
            <div className="h-5 flex-1 overflow-hidden rounded-full bg-muted/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-amber-500 transition-all"
                style={{ width: `${barWidth}%` }}
              />
            </div>
            <span className="w-12 text-right text-sm text-muted">
              {count} ({pct}%)
            </span>
          </div>
        );
      })}
    </div>
  );
}
