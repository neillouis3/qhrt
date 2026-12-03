/**
 * Admin insights across the member app.
 */

'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { Typography } from '@heroui/react';
import { AdminRangeSelect, type AdminTimeRange } from '@/components/admin/AdminRangeSelect';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Activity01Icon,
  BookOpen02Icon,
  CheckListIcon,
  UserMultiple02Icon,
} from '@hugeicons/core-free-icons';
import { InsightCard } from '@/components/admin/InsightCard';
import { ExportButton } from '@/components/admin/ExportButton';
import { BarChart, LineChart } from '@/components/admin/AdminCharts';
import type { MemberAreaKey, MemberWindow } from '@/components/admin/adminAnalytics';
import { useAdminActor } from '@/components/admin/useAdminActor';
import { useAdminAnalytics } from '@/components/admin/useAdminAnalytics';
import { AdminPage } from '@/components/admin/AdminShell';
import { DashboardBodySkeleton } from '@/components/layout/PageSkeleton';
import ErrorState from '@/components/layout/ErrorState';

const AREA_LABELS: Record<MemberAreaKey, string> = {
  checkins: 'Home check-ins',
  journal: 'Journal notes',
  lessons: 'Lessons finished',
  modules: 'Modules finished',
  certificates: 'Certificates',
  reflections: 'Reflections started',
  questionnaires: 'Questionnaires',
  readiness: 'Readiness checks',
};

function formatNum(value: number): string {
  return value.toLocaleString();
}

function peopleLabel(count: number): string {
  return count === 1 ? '1 person' : `${formatNum(count)} people`;
}

function moodLabel(score: number | null): string {
  if (score == null) return 'No mood yet';
  if (score < 1.5) return 'Heavy';
  if (score < 2.5) return 'Low';
  if (score < 3.5) return 'Steady';
  if (score < 4.5) return 'Light';
  return 'Bright';
}

function percent(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

function Panel({
  title,
  description,
  action,
  className,
  children,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`flex min-w-0 flex-col gap-5 rounded-2xl bg-default/25 p-5 ${className ?? ''}`}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <Typography type="body" className="font-medium">
            {title}
          </Typography>
          {description ? (
            <Typography type="body-sm" color="muted">
              {description}
            </Typography>
          ) : null}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

function Meter({ value }: { value: number }) {
  return (
    <span className="block h-1.5 overflow-hidden rounded-full bg-foreground/10">
      <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.min(100, value)}%` }} />
    </span>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="grid min-h-40 place-items-center text-center text-sm text-muted">{children}</p>;
}

export default function AdminInsights() {
  const { data, loading, error } = useAdminAnalytics();
  const actor = useAdminActor();
  const [timeRange, setTimeRange] = useState<AdminTimeRange>('30d');
  const [focus, setFocus] = useState<'activity' | MemberAreaKey>('activity');

  const app = data?.app;
  const practice = data?.practice;
  const days = timeRange === '7d' ? 7 : 30;
  const windowStats: MemberWindow | null = app ? (timeRange === '7d' ? app.days7 : app.days30) : null;
  const moodWindow = practice ? (timeRange === '7d' ? practice.days7 : practice.days30) : null;

  const series = useMemo(() => {
    const rows = app?.series[focus] ?? app?.series.activity ?? [];
    return rows.slice(-days);
  }, [app, days, focus]);
  const mood = useMemo(() => practice?.moodByDay.slice(-days) ?? [], [practice, days]);
  const areaMax = windowStats ? Math.max(...windowStats.areas.map((item) => item.count), 1) : 1;
  const focusLabel = focus === 'activity' ? 'All activity' : AREA_LABELS[focus];

  if (loading) {
    return (
      <AdminPage>
        <DashboardBodySkeleton />
      </AdminPage>
    );
  }

  if (error || !data || !app || !windowStats || !moodWindow) {
    return (
      <ErrorState
        title="Insights unavailable"
        description={error ?? 'Failed to load insights.'}
        onRetry={() => window.location.reload()}
        homeHref="/dashboard"
        homeLabel="Dashboard"
      />
    );
  }

  const rangeLabel = timeRange === '7d' ? 'the last 7 days' : 'the last 30 days';
  const totalActivity = windowStats.areas.reduce((sum, item) => sum + item.count, 0);
  const reflections = windowStats.reflections;
  const moodMixTotal = moodWindow.moodMix.reduce((sum, item) => sum + item.count, 0);

  return (
    <AdminPage>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Typography type="body-sm" color="muted">
          Showing {rangeLabel}
        </Typography>
        <div className="flex items-center gap-2">
          {actor?.tier === 0 ? <ExportButton href="/api/admin/export/analytics" /> : null}
          <AdminRangeSelect value={timeRange} onChange={setTimeRange} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <InsightCard
          tone="mist"
          label="Members"
          value={formatNum(app.members)}
          hint={`${formatNum(windowStats.signups)} joined`}
          icon={<HugeiconsIcon icon={UserMultiple02Icon} size={16} strokeWidth={1.5} />}
        />
        <InsightCard
          tone="meadow"
          label="Active"
          value={formatNum(windowStats.active)}
          hint={`${percent(windowStats.active, app.members)}% of members used the app`}
          icon={<HugeiconsIcon icon={Activity01Icon} size={16} strokeWidth={1.5} />}
        />
        <InsightCard
          tone="bloom"
          label="Intake done"
          value={formatNum(app.intake)}
          hint={`${formatNum(windowStats.intake)} finished in this range`}
          icon={<HugeiconsIcon icon={CheckListIcon} size={16} strokeWidth={1.5} />}
        />
        <InsightCard
          tone="dusk"
          label="Have access"
          value={formatNum(app.accessNow)}
          hint={windowStats.grants === 1 ? '1 grant in this range' : `${formatNum(windowStats.grants)} grants in this range`}
          icon={<HugeiconsIcon icon={BookOpen02Icon} size={16} strokeWidth={1.5} />}
        />
      </div>

      <Panel
        title="Activity"
        description="What members did, day by day. Pick an area to chart it on its own."
      >
        <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl tabular-nums">
                {formatNum(series.reduce((sum, row) => sum + row.count, 0))}
              </span>
              <span className="text-sm text-muted">{focusLabel.toLowerCase()}</span>
            </div>
            {series.some((row) => row.count > 0) ? (
              <BarChart data={series} label={focus === 'activity' ? 'events' : focusLabel.toLowerCase()} height={240} />
            ) : (
              <Empty>Nothing recorded in {rangeLabel}.</Empty>
            )}
          </div>

          <div className="flex flex-col gap-1 xl:border-l xl:border-border xl:pl-6">
            <AreaButton
              label="All activity"
              count={totalActivity}
              active={focus === 'activity'}
              onPress={() => setFocus('activity')}
            />
            {windowStats.areas.map((item) => (
              <AreaButton
                key={item.key}
                label={AREA_LABELS[item.key]}
                count={item.count}
                detail={
                  item.key === 'journal'
                    ? `${peopleLabel(item.people)} · ${formatNum(moodWindow.words)} words`
                    : item.key === 'reflections'
                      ? `${peopleLabel(item.people)} · ${formatNum(reflections.finished)} finished`
                      : peopleLabel(item.people)
                }
                share={item.count > 0 ? Math.max(6, percent(item.count, areaMax)) : 0}
                active={focus === item.key}
                onPress={() => setFocus(item.key)}
              />
            ))}
          </div>
        </div>
      </Panel>

      <Panel title="Modules" description={`Lessons finished, full passes and certificates in ${rangeLabel}.`}>
        {windowStats.modules.length > 0 ? (
          <div className="-mx-1 overflow-x-auto">
            <table className="w-full min-w-[40rem] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th className="px-1 pb-2 font-normal">Module</th>
                  <th className="px-1 pb-2 text-right font-normal">Lessons</th>
                  <th className="px-1 pb-2 text-right font-normal">People</th>
                  <th className="px-1 pb-2 text-right font-normal">Finished</th>
                  <th className="px-1 pb-2 text-right font-normal">Certificates</th>
                  <th className="w-40 px-1 pb-2 ps-6 font-normal">Finish rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {windowStats.modules.map((item) => {
                  const rate = percent(item.finishes, item.people);
                  return (
                    <tr key={item.id} className="tabular-nums">
                      <td className="px-1 py-3 font-medium">{item.title}</td>
                      <td className="px-1 py-3 text-right">{formatNum(item.lessons)}</td>
                      <td className="px-1 py-3 text-right">{formatNum(item.people)}</td>
                      <td className="px-1 py-3 text-right">{formatNum(item.finishes)}</td>
                      <td className="px-1 py-3 text-right">{formatNum(item.certificates)}</td>
                      <td className="px-1 py-3 ps-6">
                        <span className="flex items-center gap-2">
                          <span className="flex-1">
                            <Meter value={rate} />
                          </span>
                          <span className="w-9 text-right text-xs text-muted">{rate}%</span>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>No modules to show.</Empty>
        )}
      </Panel>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel
          title="Journal mood"
          description={
            moodWindow.avgMood == null
              ? `Average mood on notes in ${rangeLabel}.`
              : `${moodLabel(moodWindow.avgMood)} on average · ${peopleLabel(moodWindow.writers)} wrote`
          }
        >
          {mood.filter((row) => row.avg != null).length >= 2 ? (
            <LineChart data={mood.map((row) => ({ date: row.date, value: row.avg }))} height={200} />
          ) : moodMixTotal > 0 ? (
            <div className="flex flex-col gap-3">
              {moodWindow.moodMix.map((item) => (
                <div key={item.label} className="grid grid-cols-[6rem_minmax(0,1fr)_2.5rem] items-center gap-3 text-sm">
                  <span className="text-muted">{item.label}</span>
                  <Meter value={percent(item.count, moodMixTotal)} />
                  <span className="text-right tabular-nums">{item.count}</span>
                </div>
              ))}
            </div>
          ) : (
            <Empty>No journal moods in {rangeLabel}.</Empty>
          )}
        </Panel>

        <Panel title="Reflection" description={`Guided sessions in ${rangeLabel}.`}>
          <div className="grid grid-cols-3 divide-x divide-border">
            {[
              { label: 'Started', value: reflections.started },
              { label: 'Finished', value: reflections.finished },
              { label: 'People', value: reflections.people },
            ].map((item) => (
              <div key={item.label} className="flex flex-col gap-1 px-4 first:ps-0">
                <span className="text-xs text-muted">{item.label}</span>
                <span className="text-2xl tabular-nums">{formatNum(item.value)}</span>
              </div>
            ))}
          </div>
          <div className="mt-auto flex flex-col gap-2">
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-muted">Finished what they started</span>
              <span className="tabular-nums">{percent(reflections.finished, reflections.started)}%</span>
            </div>
            <Meter value={percent(reflections.finished, reflections.started)} />
          </div>
        </Panel>
      </div>
    </AdminPage>
  );
}

function AreaButton({
  label,
  count,
  detail,
  share,
  active,
  onPress,
}: {
  label: string;
  count: number;
  detail?: string;
  share?: number;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onPress}
      className={`flex flex-col gap-1.5 rounded-xl px-3 py-2 text-left transition-colors ${
        active ? 'bg-background shadow-sm' : 'hover:bg-background/50'
      }`}
    >
      <span className="flex items-baseline justify-between gap-3 text-sm">
        <span className={active ? 'font-medium' : ''}>{label}</span>
        <span className="tabular-nums">{formatNum(count)}</span>
      </span>
      {detail ? <span className="text-xs text-muted">{detail}</span> : null}
      {share != null ? <Meter value={share} /> : null}
    </button>
  );
}
