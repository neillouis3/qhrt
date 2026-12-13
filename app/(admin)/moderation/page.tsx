'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, Chip, Typography } from '@heroui/react';
import { AdminPage } from '@/components/admin/AdminShell';
import { AdminTableSkeleton } from '@/components/admin/AdminLoaders';
import { SearchBox } from '@/components/admin/content/shared/SearchBox';
import {
  EmptyState,
  fieldClass,
  FilterPills,
  formatAdminDate,
  SchemaMissing,
  sendJson,
} from '@/components/admin/platform/PlatformUi';
import type {
  FaqStatus,
  ModerationQuestion,
  ModerationTestimonial,
  TestimonialStatus,
} from '@/app/api/admin/moderation/route';

type Tab = 'testimonials' | 'questions';

const TESTIMONIAL_CHIP: Record<TestimonialStatus, { label: string; color: 'warning' | 'success' | 'default' }> = {
  pending: { label: 'Waiting', color: 'warning' },
  approved: { label: 'On site', color: 'success' },
  hidden: { label: 'Hidden', color: 'default' },
};

const FAQ_CHIP: Record<FaqStatus, { label: string; color: 'warning' | 'success' | 'default' }> = {
  new: { label: 'New', color: 'warning' },
  answered: { label: 'Answered', color: 'success' },
  archived: { label: 'Archived', color: 'default' },
};

export default function ModerationPage() {
  const [tab, setTab] = useState<Tab>('testimonials');
  const [testimonials, setTestimonials] = useState<ModerationTestimonial[]>([]);
  const [questions, setQuestions] = useState<ModerationQuestion[]>([]);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tFilter, setTFilter] = useState<TestimonialStatus | 'all'>('pending');
  const [qFilter, setQFilter] = useState<FaqStatus | 'all'>('new');
  const [query, setQuery] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    void fetch('/api/admin/moderation', { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not load the queue.');
        setTestimonials(data.testimonials ?? []);
        setQuestions(data.questions ?? []);
        setSchemaMissing(Boolean(data.schemaMissing));
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load the queue.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const needle = query.trim().toLowerCase();
  const tCounts = useMemo(
    () => ({
      all: testimonials.length,
      pending: testimonials.filter((t) => t.status === 'pending').length,
      approved: testimonials.filter((t) => t.status === 'approved').length,
      hidden: testimonials.filter((t) => t.status === 'hidden').length,
    }),
    [testimonials]
  );
  const qCounts = useMemo(
    () => ({
      all: questions.length,
      new: questions.filter((q) => q.status === 'new').length,
      answered: questions.filter((q) => q.status === 'answered').length,
      archived: questions.filter((q) => q.status === 'archived').length,
    }),
    [questions]
  );

  const visibleTestimonials = testimonials.filter(
    (item) =>
      (tFilter === 'all' || item.status === tFilter) &&
      (!needle || `${item.name} ${item.body}`.toLowerCase().includes(needle))
  );
  const visibleQuestions = questions.filter(
    (item) =>
      (qFilter === 'all' || item.status === qFilter) &&
      (!needle || `${item.name} ${item.email} ${item.question} ${item.answer ?? ''}`.toLowerCase().includes(needle))
  );

  const setTestimonialStatus = async (item: ModerationTestimonial, status: TestimonialStatus) => {
    setBusyId(item.id);
    setError(null);
    try {
      const data = await sendJson<{ reviewedAt: string }>('/api/admin/moderation', 'PATCH', {
        kind: 'testimonial',
        id: item.id,
        status,
      });
      setTestimonials((rows) =>
        rows.map((row) => (row.id === item.id ? { ...row, status, reviewedAt: data.reviewedAt } : row))
      );
      setNotice(status === 'approved' ? 'Approved. It is now on the Testimonials page.' : 'Updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update.');
    } finally {
      setBusyId(null);
    }
  };

  const setQuestionStatus = async (item: ModerationQuestion, status: FaqStatus) => {
    const answer = (drafts[item.id] ?? item.answer ?? '').trim();
    setBusyId(item.id);
    setError(null);
    try {
      const data = await sendJson<{ answeredAt: string | null }>('/api/admin/moderation', 'PATCH', {
        kind: 'faq',
        id: item.id,
        status,
        answer,
      });
      setQuestions((rows) =>
        rows.map((row) =>
          row.id === item.id
            ? {
                ...row,
                status,
                answer: status === 'answered' ? answer : row.answer,
                answeredAt: data.answeredAt ?? row.answeredAt,
              }
            : row
        )
      );
      setNotice(status === 'answered' ? 'Answer saved.' : 'Updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update.');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <AdminPage>
        <AdminTableSkeleton rows={5} toolbar />
      </AdminPage>
    );
  }

  return (
    <AdminPage>
      <div>
        <Typography type="h4" weight="normal">
          Moderation
        </Typography>
        <Typography type="body-sm" color="muted">
          Notes from the Testimonials page wait here until approved. Questions sent from the FAQ page can be answered
          or archived.
        </Typography>
      </div>

      {schemaMissing ? <SchemaMissing file="supabase/039_moderation.sql" /> : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" className="flex gap-1 rounded-xl bg-default/35 p-1">
          {(
            [
              { id: 'testimonials', label: `Testimonials${tCounts.pending ? ` · ${tCounts.pending}` : ''}` },
              { id: 'questions', label: `FAQ questions${qCounts.new ? ` · ${qCounts.new}` : ''}` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`rounded-lg px-3 py-1.5 text-sm transition-colors ${
                tab === item.id ? 'bg-background text-foreground shadow-xs' : 'text-muted hover:text-foreground'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <SearchBox onSearch={setQuery} placeholder="Search" />
      </div>

      {tab === 'testimonials' ? (
        <FilterPills
          value={tFilter}
          onChange={setTFilter}
          options={[
            { id: 'pending', label: `Waiting (${tCounts.pending})` },
            { id: 'approved', label: `On site (${tCounts.approved})` },
            { id: 'hidden', label: `Hidden (${tCounts.hidden})` },
            { id: 'all', label: `All (${tCounts.all})` },
          ]}
        />
      ) : (
        <FilterPills
          value={qFilter}
          onChange={setQFilter}
          options={[
            { id: 'new', label: `New (${qCounts.new})` },
            { id: 'answered', label: `Answered (${qCounts.answered})` },
            { id: 'archived', label: `Archived (${qCounts.archived})` },
            { id: 'all', label: `All (${qCounts.all})` },
          ]}
        />
      )}

      {error ? (
        <Typography type="body-sm" className="text-danger">
          {error}
        </Typography>
      ) : null}
      {notice ? (
        <Typography type="body-sm" color="muted">
          {notice}
        </Typography>
      ) : null}

      {tab === 'testimonials' ? (
        visibleTestimonials.length === 0 ? (
          <EmptyState>{tFilter === 'pending' ? 'Nothing waiting for review.' : 'No notes here.'}</EmptyState>
        ) : (
          <ul className="flex flex-col gap-3">
            {visibleTestimonials.map((item) => {
              const chip = TESTIMONIAL_CHIP[item.status];
              const busy = busyId === item.id;
              return (
                <li key={item.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-background p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-col">
                      <span className="text-sm font-medium">{item.name || 'Anonymous'}</span>
                      <span className="text-xs text-muted tabular-nums">{formatAdminDate(item.createdAt)}</span>
                    </div>
                    <Chip size="sm" variant="soft" color={chip.color}>
                      {chip.label}
                    </Chip>
                  </div>
                  <p className="text-sm leading-6 whitespace-pre-line">“{item.body}”</p>
                  <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
                    {item.status !== 'hidden' ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        isDisabled={busy}
                        onPress={() => void setTestimonialStatus(item, 'hidden')}
                      >
                        Hide
                      </Button>
                    ) : null}
                    {item.status !== 'approved' ? (
                      <Button
                        size="sm"
                        variant="primary"
                        isPending={busy}
                        isDisabled={busy}
                        onPress={() => void setTestimonialStatus(item, 'approved')}
                      >
                        Approve
                      </Button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )
      ) : visibleQuestions.length === 0 ? (
        <EmptyState>{qFilter === 'new' ? 'No new questions.' : 'No questions here.'}</EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {visibleQuestions.map((item) => {
            const chip = FAQ_CHIP[item.status];
            const busy = busyId === item.id;
            const draft = drafts[item.id] ?? item.answer ?? '';
            const mailto = item.email
              ? `mailto:${item.email}?subject=${encodeURIComponent('Your question to the program')}&body=${encodeURIComponent(
                  `${draft}\n\n> ${item.question}`
                )}`
              : null;
            return (
              <li key={item.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-background p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-col">
                    <span className="text-sm font-medium">
                      {item.name || 'Visitor'}
                      {item.email ? <span className="ml-2 text-xs font-normal text-muted">{item.email}</span> : null}
                    </span>
                    <span className="text-xs text-muted tabular-nums">
                      {formatAdminDate(item.createdAt)}
                      {item.answeredAt ? ` · answered ${formatAdminDate(item.answeredAt)}` : ''}
                    </span>
                  </div>
                  <Chip size="sm" variant="soft" color={chip.color}>
                    {chip.label}
                  </Chip>
                </div>
                <p className="text-sm leading-6 whitespace-pre-line">{item.question}</p>
                <div className="flex flex-col gap-2 border-t border-border pt-3">
                  <textarea
                    rows={3}
                    value={draft}
                    disabled={busy}
                    onChange={(event) => setDrafts((current) => ({ ...current, [item.id]: event.target.value }))}
                    placeholder="Write an answer…"
                    aria-label={`Answer ${item.name || 'visitor'}`}
                    className={fieldClass}
                  />
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {mailto && draft.trim() ? (
                      <a href={mailto} className="mr-auto text-sm text-brand hover:opacity-80">
                        Send by email
                      </a>
                    ) : null}
                    {item.status !== 'archived' ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        isDisabled={busy}
                        onPress={() => void setQuestionStatus(item, 'archived')}
                      >
                        Archive
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="primary"
                      isPending={busy}
                      isDisabled={busy || !draft.trim()}
                      onPress={() => void setQuestionStatus(item, 'answered')}
                    >
                      {item.status === 'answered' ? 'Update answer' : 'Save answer'}
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </AdminPage>
  );
}
