'use client';

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Button, Chip, Typography } from '@heroui/react';
import { AdminPage } from '@/components/admin/AdminShell';
import { AdminTableSkeleton } from '@/components/admin/AdminLoaders';
import { Toggle } from '@/components/admin/content/shared/Toggle';
import { ConfirmModal } from '@/components/admin/content/shared/ConfirmModal';
import { TableRowActions } from '@/components/admin/content/shared/TableRowActions';
import {
  EmptyState,
  Field,
  fieldClass,
  FilterPills,
  SchemaMissing,
  sendJson,
} from '@/components/admin/platform/PlatformUi';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ANNOUNCEMENT_ICON_SVG,
  AnnouncementBanner,
  TONE_CLASS,
} from '@/components/home/HomeAnnouncement';
import Modal from '@/components/ui/Modal';
import {
  ANNOUNCEMENT_ICONS,
  announcementStatus,
  type Announcement,
  type AnnouncementIcon,
  type AnnouncementStatus,
  type AnnouncementTone,
  type Audience,
} from '@/lib/announcements';

type Draft = {
  id?: string;
  title: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  tone: AnnouncementTone;
  icon: AnnouncementIcon;
  audience: Audience;
  startsAt: string;
  endsAt: string;
  active: boolean;
  dismissible: boolean;
};

const EMPTY_DRAFT: Draft = {
  title: '',
  body: '',
  ctaLabel: '',
  ctaHref: '',
  tone: 'info',
  icon: 'megaphone',
  audience: 'all',
  startsAt: '',
  endsAt: '',
  active: true,
  dismissible: true,
};

const STATUS_CHIP: Record<
  AnnouncementStatus,
  { label: string; color: 'success' | 'default' | 'accent' }
> = {
  live: { label: 'Live', color: 'success' },
  scheduled: { label: 'Scheduled', color: 'accent' },
  ended: { label: 'Ended', color: 'default' },
  off: { label: 'Off', color: 'default' },
};

const AUDIENCE_LABEL: Record<Audience, string> = {
  all: 'Everyone',
  free: 'Free members',
  paid: 'Paying members',
};

function toLocalInput(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function fromLocalInput(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

type Filter = 'all' | AnnouncementStatus;

function shortDate(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function whenLabel(item: Announcement, state: AnnouncementStatus): string {
  if (state === 'scheduled' && item.startsAt) return `Starts ${shortDate(item.startsAt)}`;
  if (state === 'ended' && item.endsAt) return `Ended ${shortDate(item.endsAt)}`;
  if (item.endsAt) return `Until ${shortDate(item.endsAt)}`;
  return 'No end date';
}

/** Mirrors /api/announcements: each member sees the newest live banner that matches them. */
function homePlacement(items: Announcement[]): Map<string, string> {
  const live = items
    .filter((item) => announcementStatus(item) === 'live')
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const free = live.find((item) => item.audience !== 'paid');
  const paid = live.find((item) => item.audience !== 'free');
  const placement = new Map<string, string>();
  if (free && free.id === paid?.id) placement.set(free.id, 'On Home for everyone');
  else {
    if (free) placement.set(free.id, 'On Home for free members');
    if (paid) placement.set(paid.id, 'On Home for paying members');
  }
  return placement;
}

function FormSection({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-medium">{title}</span>
        {hint ? <span className="text-xs text-muted">{hint}</span> : null}
      </div>
      {children}
    </section>
  );
}

function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { id: T; label: string; dot?: string }[];
}) {
  return (
    <div role="radiogroup" className="flex w-full rounded-xl bg-default/35 p-1">
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.id)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm whitespace-nowrap transition-colors ${
              active
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted hover:text-foreground'
            }`}
          >
            {option.dot ? (
              <span className={`size-2 rounded-full ${option.dot}`} aria-hidden />
            ) : null}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function SwitchRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm">{label}</span>
        <span className="text-xs text-muted">{hint}</span>
      </div>
      <Toggle label={label} checked={checked} onChange={onChange} />
    </div>
  );
}

const TONES: { id: AnnouncementTone; label: string }[] = [
  { id: 'info', label: 'Info' },
  { id: 'success', label: 'Good news' },
  { id: 'warning', label: 'Heads up' },
];

function IconPicker({
  value,
  tone,
  onChange,
}: {
  value: AnnouncementIcon;
  tone: AnnouncementTone;
  onChange: (icon: AnnouncementIcon) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Icon" className="grid grid-cols-7 gap-1.5">
      {ANNOUNCEMENT_ICONS.map((id) => {
        const active = id === value;
        const icon = ANNOUNCEMENT_ICON_SVG[id];
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={icon.label}
            title={icon.label}
            onClick={() => onChange(id)}
            className={`grid aspect-square place-items-center rounded-full transition-colors ${
              active ? `${TONE_CLASS[tone].icon} ring-2 ring-foreground/20` : 'text-muted hover:bg-default/40 hover:text-foreground'
            }`}
          >
            <HugeiconsIcon icon={icon.svg} size={16} strokeWidth={1.75} />
          </button>
        );
      })}
    </div>
  );
}

function TonePicker({ value, onChange }: { value: AnnouncementTone; onChange: (tone: AnnouncementTone) => void }) {
  return (
    <div role="radiogroup" aria-label="Colour" className="flex flex-col gap-1.5">
      {TONES.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.id)}
            className={`flex items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm transition-colors ${
              active ? 'bg-default/45' : 'hover:bg-default/25'
            }`}
          >
            <span className={`h-5 w-8 shrink-0 rounded-md ${TONE_CLASS[option.id].wrap} ring-1 ring-foreground/10`} />
            <span className="flex-1">{option.label}</span>
            {active ? <span className="size-1.5 rounded-full bg-foreground" aria-hidden /> : null}
          </button>
        );
      })}
    </div>
  );
}

function draftSummary(draft: Draft): string {
  if (!draft.active) return 'Saved as off. Members won’t see it.';
  const who = AUDIENCE_LABEL[draft.audience].toLowerCase();
  const start = fromLocalInput(draft.startsAt);
  const end = fromLocalInput(draft.endsAt);
  if (start && Date.parse(start) > Date.now()) return `Goes live ${shortDate(start)} for ${who}.`;
  if (end && Date.parse(end) <= Date.now()) return 'The end time has already passed.';
  return end ? `Live now for ${who}, until ${shortDate(end)}.` : `Live now for ${who}.`;
}

export default function AnnouncementsPage() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Announcement | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    void fetch('/api/admin/announcements', { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not load announcements.');
        setItems(data.announcements ?? []);
        setSchemaMissing(Boolean(data.schemaMissing));
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Could not load announcements.')
      )
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const result: Record<Filter, number> = {
      all: items.length,
      live: 0,
      scheduled: 0,
      ended: 0,
      off: 0,
    };
    for (const item of items) result[announcementStatus(item)] += 1;
    return result;
  }, [items]);

  const visible = items.filter((item) => filter === 'all' || announcementStatus(item) === filter);
  const placement = useMemo(() => homePlacement(items), [items]);
  const onHomeNow = items.flatMap((item) => {
    const label = placement.get(item.id);
    return label ? [{ item, label }] : [];
  });

  const openEditor = (item?: Announcement) => {
    setError(null);
    setDraft(
      item
        ? {
            id: item.id,
            title: item.title,
            body: item.body,
            ctaLabel: item.ctaLabel ?? '',
            ctaHref: item.ctaHref ?? '',
            tone: item.tone,
            icon: item.icon,
            audience: item.audience,
            startsAt: toLocalInput(item.startsAt),
            endsAt: toLocalInput(item.endsAt),
            active: item.active,
            dismissible: item.dismissible,
          }
        : EMPTY_DRAFT
    );
  };

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    setError(null);
    try {
      const payload = {
        ...draft,
        startsAt: fromLocalInput(draft.startsAt),
        endsAt: fromLocalInput(draft.endsAt),
      };
      const data = await sendJson<{ announcement: Announcement }>(
        '/api/admin/announcements',
        draft.id ? 'PATCH' : 'POST',
        payload
      );
      setItems((current) =>
        draft.id
          ? current.map((row) => (row.id === draft.id ? data.announcement : row))
          : [data.announcement, ...current]
      );
      setNotice(draft.id ? 'Announcement updated.' : 'Announcement created.');
      setDraft(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (item: Announcement, active: boolean) => {
    setItems((current) => current.map((row) => (row.id === item.id ? { ...row, active } : row)));
    try {
      await sendJson('/api/admin/announcements', 'PATCH', { id: item.id, active });
    } catch (err) {
      setItems((current) => current.map((row) => (row.id === item.id ? item : row)));
      setError(err instanceof Error ? err.message : 'Could not update.');
    }
  };

  const remove = async () => {
    if (!deleting) return;
    try {
      const res = await fetch(`/api/admin/announcements?id=${encodeURIComponent(deleting.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not delete.');
      setItems((current) => current.filter((row) => row.id !== deleting.id));
      setNotice('Announcement deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete.');
    } finally {
      setDeleting(null);
    }
  };

  if (loading) {
    return (
      <AdminPage>
        <AdminTableSkeleton rows={4} toolbar />
      </AdminPage>
    );
  }

  return (
    <AdminPage>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex max-w-xl flex-col gap-1">
          <Typography type="h4" weight="normal">
            Announcements
          </Typography>
          <Typography type="body-sm" color="muted">
            A banner at the top of member Home. Each member sees the newest live one meant for them.
          </Typography>
        </div>
        <Button size="sm" variant="primary" onPress={() => openEditor()} isDisabled={schemaMissing}>
          New announcement
        </Button>
      </div>

      {schemaMissing ? <SchemaMissing file="supabase/037_announcements.sql" /> : null}
      {error && !draft ? (
        <Typography type="body-sm" className="text-danger">
          {error}
        </Typography>
      ) : null}
      {notice ? (
        <Typography type="body-sm" color="muted">
          {notice}
        </Typography>
      ) : null}

      {items.length > 0 ? (
        <section className="flex flex-col gap-3 rounded-2xl bg-default/25 p-4 sm:p-5">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-medium">On member Home now</span>
            <span className="text-xs text-muted">
              {onHomeNow.length === 0
                ? 'No banner is showing. Turn one on or create a new one.'
                : 'This is exactly what members see at the top of Home.'}
            </span>
          </div>
          {onHomeNow.map(({ item, label }) => (
            <div key={item.id} className="flex flex-col gap-1.5">
              {onHomeNow.length > 1 ? <span className="text-xs text-muted">{label}</span> : null}
              <AnnouncementBanner announcement={item} />
            </div>
          ))}
        </section>
      ) : null}

      <FilterPills
        value={filter}
        onChange={setFilter}
        options={[
          { id: 'all', label: `All (${counts.all})` },
          { id: 'live', label: `Live (${counts.live})` },
          { id: 'scheduled', label: `Scheduled (${counts.scheduled})` },
          { id: 'ended', label: `Ended (${counts.ended})` },
          { id: 'off', label: `Off (${counts.off})` },
        ]}
      />

      {visible.length === 0 ? (
        <EmptyState>
          {items.length === 0
            ? 'No announcements yet. Create one to show a banner on member Home.'
            : 'Nothing here.'}
        </EmptyState>
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-background">
          {visible.map((item) => {
            const state = announcementStatus(item);
            const status = STATUS_CHIP[state];
            const icon = ANNOUNCEMENT_ICON_SVG[item.icon] ?? ANNOUNCEMENT_ICON_SVG.megaphone;
            const covered = state === 'live' && !placement.has(item.id);
            const meta = [
              AUDIENCE_LABEL[item.audience],
              whenLabel(item, state),
              item.ctaLabel && item.ctaHref ? `Button: ${item.ctaLabel}` : null,
            ].filter(Boolean);
            return (
              <li key={item.id} className="flex items-center gap-4 px-4 py-3.5">
                <button
                  type="button"
                  onClick={() => openEditor(item)}
                  disabled={schemaMissing}
                  className={`flex min-w-0 flex-1 items-center gap-3 text-left ${
                    state === 'live' ? '' : 'opacity-60'
                  }`}
                >
                  <span
                    className={`grid size-9 shrink-0 place-items-center rounded-full ${TONE_CLASS[item.tone].icon}`}
                  >
                    <HugeiconsIcon icon={icon.svg} size={16} strokeWidth={1.75} />
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-sm font-medium">{item.title}</span>
                    <span className="truncate text-xs text-muted tabular-nums">
                      {item.body ? `${item.body} · ` : ''}
                      {meta.join(' · ')}
                    </span>
                  </span>
                </button>
                <div className="flex shrink-0 items-center gap-3">
                  {covered ? (
                    <span className="hidden text-xs text-muted md:inline">Hidden by a newer banner</span>
                  ) : null}
                  <Chip size="sm" variant="soft" color={status.color}>
                    {placement.has(item.id) ? 'On Home' : status.label}
                  </Chip>
                  <Toggle
                    label={item.active ? 'Turn off' : 'Turn on'}
                    checked={item.active}
                    onChange={(value) => void toggleActive(item, value)}
                  />
                  <TableRowActions
                    name={item.title}
                    onEdit={schemaMissing ? undefined : () => openEditor(item)}
                    onDelete={schemaMissing ? undefined : () => setDeleting(item)}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        isOpen={draft !== null}
        onClose={() => setDraft(null)}
        title={draft?.id ? 'Edit announcement' : 'New announcement'}
        size="xl"
      >
        {draft ? (
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-3 rounded-2xl bg-default/25 p-4 sm:p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs text-muted">Preview on member Home</span>
                <span className="text-xs text-muted">{draftSummary(draft)}</span>
              </div>
              <div className="flex flex-col gap-4 rounded-xl bg-background p-4">
                <span className="h-3.5 w-44 rounded-full bg-default/60" aria-hidden />
                <AnnouncementBanner
                  announcement={{
                    title: draft.title.trim() || 'Your headline',
                    body: draft.body.trim(),
                    ctaLabel: draft.ctaLabel.trim() || null,
                    ctaHref: draft.ctaHref.trim() || null,
                    tone: draft.tone,
                    icon: draft.icon,
                    dismissible: draft.dismissible,
                  }}
                />
                <div className="grid grid-cols-3 gap-2" aria-hidden>
                  <span className="h-12 rounded-lg bg-default/30" />
                  <span className="h-12 rounded-lg bg-default/30" />
                  <span className="h-12 rounded-lg bg-default/30" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
              <div className="flex flex-col gap-7">
                <FormSection title="Message">
                  <Field label="Headline" hint={`${draft.title.length}/140`}>
                    <input
                      autoFocus
                      className={fieldClass}
                      maxLength={140}
                      value={draft.title}
                      onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                      placeholder="New module: Emotional Resiliency"
                    />
                  </Field>
                  <Field label="Details" hint="Optional. Shown next to the headline on wider screens.">
                    <textarea
                      className={`${fieldClass} resize-none`}
                      rows={2}
                      maxLength={400}
                      value={draft.body}
                      onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                      placeholder="One short sentence about what changed."
                    />
                  </Field>
                </FormSection>

                <FormSection title="Button" hint="Optional. Fill in both to add a link on the right of the banner.">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field label="Label">
                      <input
                        className={fieldClass}
                        maxLength={40}
                        value={draft.ctaLabel}
                        onChange={(e) => setDraft({ ...draft, ctaLabel: e.target.value })}
                        placeholder="Take a look"
                      />
                    </Field>
                    <Field label="Link">
                      <input
                        className={fieldClass}
                        value={draft.ctaHref}
                        onChange={(e) => setDraft({ ...draft, ctaHref: e.target.value })}
                        placeholder="/lessons or https://…"
                      />
                    </Field>
                  </div>
                </FormSection>

                <FormSection
                  title="Who and when"
                  hint="Leave the start empty to go live now, and the end empty to keep it up."
                >
                  <Segmented
                    value={draft.audience}
                    onChange={(audience) => setDraft({ ...draft, audience })}
                    options={[
                      { id: 'all', label: 'Everyone' },
                      { id: 'free', label: 'Free members' },
                      { id: 'paid', label: 'Paying members' },
                    ]}
                  />
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field label="Starts">
                      <input
                        type="datetime-local"
                        className={fieldClass}
                        value={draft.startsAt}
                        onChange={(e) => setDraft({ ...draft, startsAt: e.target.value })}
                      />
                    </Field>
                    <Field label="Ends">
                      <input
                        type="datetime-local"
                        className={fieldClass}
                        value={draft.endsAt}
                        onChange={(e) => setDraft({ ...draft, endsAt: e.target.value })}
                      />
                    </Field>
                  </div>
                </FormSection>
              </div>

              <aside className="flex flex-col gap-6 self-start rounded-2xl border border-border p-4">
                <FormSection title="Icon">
                  <IconPicker
                    value={draft.icon}
                    tone={draft.tone}
                    onChange={(icon) => setDraft({ ...draft, icon })}
                  />
                </FormSection>
                <FormSection title="Colour">
                  <TonePicker value={draft.tone} onChange={(tone) => setDraft({ ...draft, tone })} />
                </FormSection>
                <div className="-mx-4 -mb-4 flex flex-col divide-y divide-border border-t border-border">
                  <SwitchRow
                    label="Show to members"
                    hint="Off keeps it saved but hidden."
                    checked={draft.active}
                    onChange={(active) => setDraft({ ...draft, active })}
                  />
                  <SwitchRow
                    label="Members can dismiss"
                    hint="Adds a close button."
                    checked={draft.dismissible}
                    onChange={(dismissible) => setDraft({ ...draft, dismissible })}
                  />
                </div>
              </aside>
            </div>

            {error ? (
              <Typography type="body-sm" className="text-danger">
                {error}
              </Typography>
            ) : null}
            <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
              <Button size="sm" variant="ghost" onPress={() => setDraft(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                variant="primary"
                isPending={saving}
                isDisabled={saving || !draft.title.trim()}
                onPress={() => void save()}
              >
                {draft.id ? 'Save changes' : draft.active ? 'Publish' : 'Save'}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmModal
        isOpen={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => void remove()}
        title="Delete announcement?"
        message={`“${deleting?.title ?? ''}” will be removed for everyone.`}
        confirmLabel="Delete"
        requireCode={false}
      />
    </AdminPage>
  );
}
