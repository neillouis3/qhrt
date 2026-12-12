'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Typography, buttonVariants } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import type { MemberAssessmentResults } from '@/app/api/user/results/route';

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatScore(value: number | null): string {
  if (value === null) return '';
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function Comparison({ item }: { item: MemberAssessmentResults }) {
  const previous = item.previous;
  if (!previous) return null;
  const latestOutcome = item.latest.outcomes[0]?.label ?? null;
  const sameOutcome = latestOutcome === previous.outcome;
  const diff =
    item.latest.score !== null && previous.score !== null ? Math.round((item.latest.score - previous.score) * 10) / 10 : null;

  return (
    <div className="flex flex-col gap-1 rounded-xl bg-default/25 px-4 py-3 text-sm">
      <span className="text-xs text-muted">Compared with {formatDate(previous.completedAt)}</span>
      <span>
        {sameOutcome ? (
          <>Same result as last time{latestOutcome ? `: ${latestOutcome}` : ''}.</>
        ) : (
          <>
            {previous.outcome ?? 'No result'} <span className="text-muted">→</span> {latestOutcome ?? 'No result'}
          </>
        )}
        {diff !== null && diff !== 0 ? (
          <span className="text-muted">
            {' '}
            Score {diff > 0 ? 'up' : 'down'} {Math.abs(diff)} ({formatScore(previous.score)} to{' '}
            {formatScore(item.latest.score)}).
          </span>
        ) : null}
      </span>
    </div>
  );
}

export default function ProfileResults() {
  const [items, setItems] = useState<MemberAssessmentResults[] | null>(null);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/user/results', { signal: controller.signal, cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not load your results.');
        setItems(data.results ?? []);
      })
      .catch((err) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Could not load your results.');
      });
    return () => controller.abort();
  }, []);

  if (error) return <p className="text-sm text-danger">{error}</p>;
  if (!items) return <div className="h-40 animate-pulse rounded-2xl bg-default/30" />;

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-2xl bg-default/25 px-6 py-8">
        <Typography type="body" className="font-medium">
          No results yet
        </Typography>
        <Typography type="body-sm" color="muted" className="max-w-lg">
          Check-ins inside each module help you notice your own patterns. When you finish one, your result and the
          workbooks it suggests are saved here, and you can retake it later to compare.
        </Typography>
        <Link href="/lessons" className={buttonVariants({ size: 'sm', variant: 'primary' })}>
          Browse lessons
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Typography type="body-sm" color="muted">
        These are educational check-ins, not a diagnosis. Retake one any time to see what has changed.
      </Typography>
      <ul className="flex flex-col gap-4">
        {items.map((item) => {
          const outcome = item.latest.outcomes[0];
          const workbooks = item.latest.outcomes.flatMap((o) => o.workbooks);
          const showHistory = expanded === item.assessmentId;
          return (
            <li key={item.assessmentId} className="flex flex-col gap-4 rounded-2xl border border-border p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <Typography type="body" className="font-medium">
                    {item.title}
                  </Typography>
                  <span className="text-xs text-muted">
                    Last taken {formatDate(item.latest.completedAt)}
                    {item.history.length > 1 ? ` · taken ${item.history.length} times` : ''}
                  </span>
                </div>
                {item.active && item.slug ? (
                  <Link
                    href={`/assessments/${item.slug}`}
                    className={buttonVariants({ size: 'sm', variant: 'outline' })}
                  >
                    Retake
                  </Link>
                ) : null}
              </div>

              {outcome ? (
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="text-lg tracking-tight">{outcome.label}</span>
                    {item.latest.score !== null ? (
                      <span className="text-xs text-muted tabular-nums">Score {formatScore(item.latest.score)}</span>
                    ) : null}
                  </div>
                  {outcome.summary ? (
                    <p className="max-w-2xl text-sm leading-6 text-foreground/85">{outcome.summary}</p>
                  ) : null}
                </div>
              ) : (
                <p className="text-sm text-muted">Saved without a result.</p>
              )}

              <Comparison item={item} />

              {workbooks.length > 0 ? (
                <div className="flex flex-col gap-2">
                  <span className="text-xs text-muted">Suggested workbooks</span>
                  <ul className="flex flex-col gap-1.5">
                    {workbooks.map((workbook) => {
                      const external = /^https?:\/\//.test(workbook.url);
                      return (
                        <li key={workbook.id}>
                          <a
                            href={workbook.url}
                            target={external ? '_blank' : undefined}
                            rel={external ? 'noreferrer' : undefined}
                            className="group flex items-center justify-between gap-3 rounded-xl bg-default/25 px-4 py-2.5 transition-colors hover:bg-default/45"
                          >
                            <span className="flex min-w-0 flex-col">
                              <span className="text-sm font-medium">{workbook.title}</span>
                              {workbook.description ? (
                                <span className="line-clamp-1 text-xs text-muted">{workbook.description}</span>
                              ) : null}
                            </span>
                            <HugeiconsIcon
                              icon={ArrowRight01Icon}
                              size={14}
                              strokeWidth={1.75}
                              className="shrink-0 text-muted group-hover:text-foreground"
                            />
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}

              {item.history.length > 1 ? (
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setExpanded(showHistory ? null : item.assessmentId)}
                    className="w-fit text-xs text-muted hover:text-foreground"
                  >
                    {showHistory ? 'Hide history' : `Show all ${item.history.length} attempts`}
                  </button>
                  {showHistory ? (
                    <ul className="flex flex-col divide-y divide-border text-sm">
                      {item.history.map((attempt) => (
                        <li key={attempt.id} className="flex items-center justify-between gap-3 py-2">
                          <span>{attempt.outcome ?? 'No result'}</span>
                          <span className="text-xs text-muted tabular-nums">
                            {attempt.score !== null ? `Score ${formatScore(attempt.score)} · ` : ''}
                            {formatDate(attempt.completedAt)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
