'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDown01Icon, Calendar03Icon, ViewIcon } from '@hugeicons/core-free-icons';
import type { PublishState } from '@/lib/modules';

export function formatPublishTime(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** Local `datetime-local` value for tomorrow at 9:00. */
function defaultScheduleValue(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(9, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export type PublishStatusText = { label: string; detail: string; tone: 'live' | 'pending' | 'draft' };

export function publishStatusText(input: {
  isNew?: boolean;
  state: PublishState;
  publishAt: string | null;
  hasDraft?: boolean;
  draftPublishAt?: string | null;
}): PublishStatusText {
  if (input.isNew) return { label: 'New', detail: 'Not saved yet', tone: 'draft' };
  if (input.state === 'live' && input.hasDraft) {
    return input.draftPublishAt
      ? { label: 'Live', detail: `Changes publish ${formatPublishTime(input.draftPublishAt)}`, tone: 'pending' }
      : { label: 'Live', detail: 'Unpublished changes', tone: 'pending' };
  }
  if (input.state === 'live') return { label: 'Live', detail: 'Members see this', tone: 'live' };
  if (input.state === 'scheduled') {
    return { label: 'Scheduled', detail: formatPublishTime(input.publishAt), tone: 'pending' };
  }
  return { label: 'Draft', detail: 'Hidden from members', tone: 'draft' };
}

export function PublishStatus({
  text,
  compact,
  wrap,
}: {
  text: PublishStatusText;
  compact?: boolean;
  wrap?: boolean;
}) {
  const dot =
    text.tone === 'live' ? 'bg-success' : text.tone === 'pending' ? 'bg-warning' : 'bg-foreground/25';
  return (
    <span
      className={`inline-flex min-w-0 items-center gap-2 ${compact ? 'text-xs' : 'text-sm'} ${
        wrap ? 'flex-wrap' : ''
      }`}
    >
      <span className={`size-1.5 shrink-0 rounded-full ${dot}`} />
      <span>{text.label}</span>
      {text.detail ? (
        <span className={wrap ? 'basis-full pl-3.5 text-muted' : 'truncate text-muted'}>{text.detail}</span>
      ) : null}
    </span>
  );
}

/** Primary button with "now" and "schedule" choices. */
export function PublishMenuButton({
  label,
  scheduleLabel = 'Show to members on',
  disabled,
  placement = 'below',
  fullWidth,
  onPublishNow,
  onSchedule,
}: {
  label: string;
  scheduleLabel?: string;
  disabled?: boolean;
  placement?: 'below' | 'above';
  fullWidth?: boolean;
  onPublishNow: () => void;
  onSchedule: (iso: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const [when, setWhen] = useState(defaultScheduleValue);
  const [pastError, setPastError] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) {
        setOpen(false);
        setScheduling(false);
      }
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  const at = new Date(when);
  const whenIso = Number.isNaN(at.getTime()) ? '' : at.toISOString();
  const close = () => {
    setOpen(false);
    setScheduling(false);
  };

  return (
    <div ref={ref} className={`relative ${fullWidth ? 'w-full' : ''}`}>
      <Button
        size="sm"
        variant="primary"
        className={fullWidth ? 'w-full' : ''}
        isDisabled={disabled}
        onPress={() => setOpen((value) => !value)}
      >
        {label}
        <HugeiconsIcon icon={ArrowDown01Icon} size={14} strokeWidth={2} />
      </Button>
      {open ? (
        <div
          className={`absolute right-0 z-50 w-72 rounded-2xl bg-overlay p-2 shadow-lg ring-1 ring-foreground/10 ${
            placement === 'above' ? 'bottom-full mb-2' : 'top-full mt-2'
          }`}
        >
          {scheduling ? (
            <div className="flex flex-col gap-3 p-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs text-muted">{scheduleLabel}</span>
                <input
                  type="datetime-local"
                  value={when}
                  onChange={(event) => {
                    setWhen(event.target.value);
                    setPastError(false);
                  }}
                  className="h-9 rounded-xl bg-default/40 px-3 text-sm outline-none"
                />
              </label>
              {pastError ? <p className="text-xs text-danger">Pick a time in the future.</p> : null}
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="ghost" onPress={() => setScheduling(false)}>
                  Back
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  isDisabled={!whenIso}
                  onPress={() => {
                    if (Date.parse(whenIso) <= Date.now()) {
                      setPastError(true);
                      return;
                    }
                    close();
                    onSchedule(whenIso);
                  }}
                >
                  Schedule
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col">
              <button
                type="button"
                className="flex flex-col items-start rounded-xl px-3 py-2 text-left hover:bg-default/40"
                onClick={() => {
                  close();
                  onPublishNow();
                }}
              >
                <span className="text-sm">{label} now</span>
                <span className="text-xs text-muted">Members see it right away.</span>
              </button>
              <button
                type="button"
                className="flex flex-col items-start rounded-xl px-3 py-2 text-left hover:bg-default/40"
                onClick={() => setScheduling(true)}
              >
                <span className="inline-flex items-center gap-1.5 text-sm">
                  <HugeiconsIcon icon={Calendar03Icon} size={14} strokeWidth={1.75} />
                  Schedule…
                </span>
                <span className="text-xs text-muted">Pick a date and time.</span>
              </button>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function PublishBar({
  isNew,
  state,
  publishAt,
  hasDraft,
  draftPublishAt,
  holdsDraft,
  saving,
  disabled,
  layout = 'row',
  onSaveDraft,
  onPublishNow,
  onSchedule,
  onDiscard,
  onPreview,
  onCancel,
}: {
  isNew: boolean;
  state: PublishState;
  publishAt: string | null;
  hasDraft: boolean;
  draftPublishAt: string | null;
  /** True when saving keeps members on the live copy (a live chapter with slides). */
  holdsDraft: boolean;
  saving: boolean;
  disabled: boolean;
  layout?: 'row' | 'stack';
  onSaveDraft: () => void;
  onPublishNow: () => void;
  onSchedule: (iso: string) => void;
  onDiscard?: () => void;
  onPreview?: () => void;
  onCancel: () => void;
}) {
  const status = publishStatusText({ isNew, state, publishAt, hasDraft, draftPublishAt });
  const live = state === 'live' && !isNew;
  const draftLabel = live && !holdsDraft ? 'Save' : 'Save draft';
  const publishLabel = live && holdsDraft ? 'Publish changes' : 'Publish';
  const stack = layout === 'stack';

  const discard = hasDraft && onDiscard ? (
    <button type="button" className="text-sm text-muted hover:text-foreground" onClick={onDiscard}>
      Discard changes
    </button>
  ) : null;

  if (stack) {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <PublishStatus text={status} wrap />
          {discard}
        </div>
        <div className="flex flex-col gap-2.5">
          {onPreview ? (
            <Button
              size="sm"
              variant="ghost"
              className="w-full"
              isDisabled={disabled || saving}
              onPress={onPreview}
            >
              <HugeiconsIcon icon={ViewIcon} size={16} strokeWidth={1.75} />
              Preview
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="outline"
            className="w-full"
            isPending={saving}
            isDisabled={disabled || saving}
            onPress={onSaveDraft}
          >
            {draftLabel}
          </Button>
          <PublishMenuButton
            label={publishLabel}
            scheduleLabel={live && holdsDraft ? 'Publish these changes on' : 'Show to members on'}
            disabled={disabled || saving}
            placement="above"
            fullWidth
            onPublishNow={onPublishNow}
            onSchedule={onSchedule}
          />
        </div>
        <Button size="sm" variant="ghost" className="w-full" onPress={onCancel}>
          Cancel
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
      <div className="flex min-w-0 items-center gap-3">
        <PublishStatus text={status} />
        {discard}
      </div>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="ghost" onPress={onCancel}>
          Cancel
        </Button>
        {onPreview ? (
          <Button size="sm" variant="ghost" isDisabled={disabled || saving} onPress={onPreview}>
            <HugeiconsIcon icon={ViewIcon} size={16} strokeWidth={1.75} />
            Preview
          </Button>
        ) : null}
        <Button
          size="sm"
          variant="outline"
          isPending={saving}
          isDisabled={disabled || saving}
          onPress={onSaveDraft}
        >
          {draftLabel}
        </Button>
        <PublishMenuButton
          label={publishLabel}
          scheduleLabel={live && holdsDraft ? 'Publish these changes on' : 'Show to members on'}
          disabled={disabled || saving}
          onPublishNow={onPublishNow}
          onSchedule={onSchedule}
        />
      </div>
    </div>
  );
}
