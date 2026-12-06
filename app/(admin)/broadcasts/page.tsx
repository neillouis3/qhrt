'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button, Chip, Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon, Notification03Icon } from '@hugeicons/core-free-icons';
import { AdminPage } from '@/components/admin/AdminShell';
import { AdminTableSkeleton } from '@/components/admin/AdminLoaders';
import { ConfirmModal } from '@/components/admin/content/shared/ConfirmModal';
import {
  EmptyState,
  Field,
  fieldClass,
  formatAdminDate,
  SchemaMissing,
  sendJson,
} from '@/components/admin/platform/PlatformUi';
import Modal from '@/components/ui/Modal';
import type { AdminBroadcast } from '@/app/api/admin/notifications/route';
import type { MemberAudience } from '@/lib/audience';

const AUDIENCES: { id: MemberAudience; label: string; hint: string }[] = [
  { id: 'all', label: 'Everyone', hint: 'Every member account.' },
  { id: 'free', label: 'Free members', hint: 'Members on Foundation only.' },
  { id: 'paid', label: 'Paying members', hint: 'Members with a module, bundle, or Everything.' },
  { id: 'inactive_30d', label: 'Inactive 30+ days', hint: 'No sign-in or session in the last 30 days.' },
];

const AUDIENCE_LABEL = Object.fromEntries(AUDIENCES.map((a) => [a.id, a.label])) as Record<
  MemberAudience,
  string
>;

const STEPS = ['Message', 'Audience', 'Review'] as const;

function StepTabs({
  step,
  canAdvance,
  onStep,
}: {
  step: number;
  canAdvance: boolean;
  onStep: (step: number) => void;
}) {
  return (
    <ol className="flex items-center gap-2">
      {STEPS.map((label, index) => {
        const current = index === step;
        const done = index < step;
        const reachable = index <= step || canAdvance;
        return (
          <li key={label} className="flex items-center gap-2">
            <button
              type="button"
              disabled={!reachable}
              onClick={() => onStep(index)}
              aria-current={current ? 'step' : undefined}
              className="flex items-center gap-2 text-sm disabled:cursor-not-allowed"
            >
              <span
                className={`grid size-6 shrink-0 place-items-center rounded-full text-xs tabular-nums ${
                  current || done ? 'bg-foreground text-background' : 'bg-default/50 text-muted'
                }`}
              >
                {done ? '✓' : index + 1}
              </span>
              <span className={current ? 'text-foreground' : 'text-muted'}>{label}</span>
            </button>
            {index < STEPS.length - 1 ? <span className="h-px w-8 bg-border" aria-hidden /> : null}
          </li>
        );
      })}
    </ol>
  );
}

function InboxPreview({ title, body, href }: { title: string; body: string; href: string }) {
  return (
    <aside className="flex flex-col gap-2">
      <span className="text-xs text-muted">What members see in the bell</span>
      <div className="overflow-hidden rounded-2xl border border-border bg-background">
        <div className="flex items-center gap-2 px-4 py-3">
          <HugeiconsIcon icon={Notification03Icon} size={16} strokeWidth={1.5} className="text-muted" />
          <span className="text-sm font-medium">Notifications</span>
        </div>
        <div className="border-t border-border px-4 py-3">
          <div className="flex gap-3">
            <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand" aria-hidden />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className={`text-sm font-medium ${title.trim() ? '' : 'text-muted'}`}>
                {title.trim() || 'Your title'}
              </span>
              {body.trim() ? (
                <span className="text-sm text-muted whitespace-pre-line">{body.trim()}</span>
              ) : null}
              <span className="flex items-center gap-1 text-xs text-muted">
                Just now
                {href.trim() ? (
                  <>
                    {' · Open'}
                    <HugeiconsIcon icon={ArrowRight01Icon} size={12} strokeWidth={1.75} />
                  </>
                ) : null}
              </span>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}

function ReviewRow({ label, value, onEdit }: { label: string; value: string; onEdit: () => void }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <dt className="text-xs text-muted">{label}</dt>
        <dd className="text-sm whitespace-pre-line">{value}</dd>
      </div>
      <button type="button" onClick={onEdit} className="shrink-0 text-sm text-muted hover:text-foreground">
        Edit
      </button>
    </div>
  );
}

export default function BroadcastsPage() {
  const [items, setItems] = useState<AdminBroadcast[]>([]);
  const [loading, setLoading] = useState(true);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [href, setHref] = useState('');
  const [audience, setAudience] = useState<MemberAudience>('all');
  const [estimate, setEstimate] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [withdrawing, setWithdrawing] = useState<AdminBroadcast | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    void fetch('/api/admin/notifications', { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not load broadcasts.');
        setItems(data.broadcasts ?? []);
        setSchemaMissing(Boolean(data.schemaMissing));
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load broadcasts.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setEstimate(null);
    void fetch(`/api/admin/notifications?estimate=${audience}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : { count: null }))
      .then((data) => {
        if (!cancelled) setEstimate(typeof data.count === 'number' ? data.count : null);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [audience, open]);

  const openComposer = () => {
    setError(null);
    setTitle('');
    setBody('');
    setHref('');
    setAudience('all');
    setStep(0);
    setOpen(true);
  };

  const closeComposer = () => {
    setOpen(false);
    setError(null);
  };

  const send = async () => {
    setSending(true);
    setError(null);
    try {
      const data = await sendJson<{ broadcast: AdminBroadcast }>('/api/admin/notifications', 'POST', {
        title,
        body,
        href,
        audience,
      });
      setItems((rows) => [data.broadcast, ...rows]);
      setNotice(`Sent to ${data.broadcast.recipients} member${data.broadcast.recipients === 1 ? '' : 's'}.`);
      closeComposer();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send.');
    } finally {
      setSending(false);
    }
  };

  const withdraw = async () => {
    if (!withdrawing) return;
    try {
      const res = await fetch(`/api/admin/notifications?id=${encodeURIComponent(withdrawing.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not withdraw.');
      setItems((rows) => rows.filter((row) => row.id !== withdrawing.id));
      setNotice('Broadcast withdrawn from member inboxes.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not withdraw.');
    } finally {
      setWithdrawing(null);
    }
  };

  const hasTitle = Boolean(title.trim());
  const reachLabel =
    estimate === null ? 'Counting members…' : `Reaches about ${estimate} member${estimate === 1 ? '' : 's'}.`;

  if (loading) {
    return (
      <AdminPage>
        <AdminTableSkeleton rows={4} toolbar />
      </AdminPage>
    );
  }

  return (
    <AdminPage>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Typography type="h4" weight="normal">
            Broadcasts
          </Typography>
          <Typography type="body-sm" color="muted">
            Send a message to members&apos; in-app inbox (the bell at the top of the member app).
          </Typography>
        </div>
        <Button size="sm" variant="primary" onPress={openComposer} isDisabled={schemaMissing}>
          New broadcast
        </Button>
      </div>

      {schemaMissing ? <SchemaMissing file="supabase/041_notifications.sql" /> : null}
      {error && !open ? (
        <Typography type="body-sm" className="text-danger">
          {error}
        </Typography>
      ) : null}
      {notice ? (
        <Typography type="body-sm" color="muted">
          {notice}
        </Typography>
      ) : null}

      {items.length === 0 ? (
        <EmptyState>No broadcasts sent yet.</EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => {
            const rate = item.recipients ? Math.round((item.reads / item.recipients) * 100) : 0;
            return (
              <li key={item.id} className="flex flex-col gap-2 rounded-2xl border border-border bg-background p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Chip size="sm" variant="soft">
                      {AUDIENCE_LABEL[item.audience]}
                    </Chip>
                    <span className="text-xs text-muted tabular-nums">{formatAdminDate(item.createdAt)}</span>
                  </div>
                  <Button size="sm" variant="ghost" onPress={() => setWithdrawing(item)}>
                    Withdraw
                  </Button>
                </div>
                <span className="text-sm font-medium">{item.title}</span>
                {item.body ? <p className="text-sm text-muted whitespace-pre-line">{item.body}</p> : null}
                {item.href ? <span className="text-xs text-muted">Links to {item.href}</span> : null}
                <div className="flex flex-col gap-1.5 pt-1">
                  <div className="h-1 overflow-hidden rounded-full bg-foreground/10">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${rate}%` }} />
                  </div>
                  <span className="text-xs text-muted tabular-nums">
                    Read by {item.reads} of {item.recipients} · {rate}%
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal isOpen={open} onClose={closeComposer} title="New broadcast" size="xl" tall={false}>
        <div className="flex flex-col gap-5">
          <StepTabs step={step} canAdvance={hasTitle} onStep={setStep} />

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
            {step === 0 ? (
              <div className="flex flex-col gap-4">
                <Field label="Title">
                  <input
                    className={fieldClass}
                    maxLength={120}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="A new practice is ready"
                  />
                </Field>
                <Field label="Message" hint="Optional. Shown under the title in the inbox.">
                  <textarea
                    className={`${fieldClass} resize-none`}
                    rows={4}
                    maxLength={1000}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="Two minutes of grounding for evenings that run long."
                  />
                </Field>
                <Field label="Link" hint="Optional. An app path like /practice, or an https:// link.">
                  <input
                    className={fieldClass}
                    value={href}
                    onChange={(e) => setHref(e.target.value)}
                    placeholder="/practice"
                  />
                </Field>
              </div>
            ) : null}

            {step === 1 ? (
              <div className="flex flex-col gap-3">
                <span className="text-sm font-medium">Who gets this</span>
                {AUDIENCES.map((option) => {
                  const selected = audience === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setAudience(option.id)}
                      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                        selected
                          ? 'border-foreground/20 bg-default/45'
                          : 'border-border hover:bg-default/25'
                      }`}
                    >
                      <span
                        className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border ${
                          selected ? 'border-foreground bg-foreground' : 'border-muted'
                        }`}
                        aria-hidden
                      >
                        {selected ? <span className="size-1.5 rounded-full bg-background" /> : null}
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="text-sm">{option.label}</span>
                        <span className="text-xs text-muted">{option.hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : null}

            {step === 2 ? (
              <dl className="flex flex-col divide-y divide-border">
                <ReviewRow label="Title" value={title.trim() || 'Missing'} onEdit={() => setStep(0)} />
                <ReviewRow label="Message" value={body.trim() || 'Title only'} onEdit={() => setStep(0)} />
                <ReviewRow label="Link" value={href.trim() || 'No link'} onEdit={() => setStep(0)} />
                <ReviewRow
                  label="Audience"
                  value={AUDIENCE_LABEL[audience]}
                  onEdit={() => setStep(1)}
                />
              </dl>
            ) : null}

            <div className="flex flex-col gap-4">
              <InboxPreview title={title} body={body} href={href} />
              {step > 0 ? (
                <p className="text-xs text-muted">
                  {reachLabel}
                  {step === 2
                    ? ' It cannot be edited after sending. You can still withdraw it later.'
                    : ''}
                </p>
              ) : null}
            </div>
          </div>

          {error && open ? (
            <Typography type="body-sm" className="text-danger">
              {error}
            </Typography>
          ) : null}

          <div className="flex items-center justify-between gap-2 border-t border-border pt-4">
            <Button
              size="sm"
              variant="ghost"
              onPress={() => (step === 0 ? closeComposer() : setStep(step - 1))}
            >
              {step === 0 ? 'Cancel' : 'Back'}
            </Button>
            {step < STEPS.length - 1 ? (
              <Button
                size="sm"
                variant="primary"
                isDisabled={!hasTitle}
                onPress={() => setStep(step + 1)}
              >
                Next
              </Button>
            ) : (
              <Button
                size="sm"
                variant="primary"
                isPending={sending}
                isDisabled={sending || !hasTitle || estimate === 0}
                onPress={() => void send()}
              >
                Send broadcast
              </Button>
            )}
          </div>
        </div>
      </Modal>

      <ConfirmModal
        isOpen={withdrawing !== null}
        onClose={() => setWithdrawing(null)}
        onConfirm={() => void withdraw()}
        title="Withdraw broadcast?"
        message={`“${withdrawing?.title ?? ''}” will be removed from every member's inbox.`}
        confirmLabel="Withdraw"
        requireCode={false}
      />
    </AdminPage>
  );
}
