'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Button, Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowUpRight01Icon } from '@hugeicons/core-free-icons';
import { AdminPage } from '@/components/admin/AdminShell';
import { AdminSettingsSkeleton } from '@/components/admin/AdminLoaders';
import { FieldRow } from '@/components/admin/site/FieldEditor';
import SitePreview from '@/components/admin/site/SitePreview';
import { formatAdminDate, SchemaMissing, sendJson } from '@/components/admin/platform/PlatformUi';
import {
  SITE_PAGES,
  type ContentOverrides,
  type ContentValue,
  type Field,
  type SitePageDef,
} from '@/lib/siteContentSchema';

function sameValue(a: ContentValue | undefined, b: ContentValue | undefined) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function pageKeys(page: SitePageDef): string[] {
  return page.sections.flatMap((section) => section.fields.map((field) => field.key));
}

export default function SiteContentPage() {
  const [saved, setSaved] = useState<ContentOverrides>({});
  const [draft, setDraft] = useState<ContentOverrides>({});
  const [pageId, setPageId] = useState(SITE_PAGES[0]?.id ?? '');
  const [showPreview, setShowPreview] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch('/api/admin/site-content', { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not load the site content.');
        if (cancelled) return;
        setSaved(data.overrides ?? {});
        setDraft(data.overrides ?? {});
        setSchemaMissing(Boolean(data.schemaMissing));
        setUpdatedAt(data.updatedAt ?? null);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load the site content.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const valueOf = useCallback(
    (field: Field): ContentValue => (field.key in draft ? (draft[field.key] as ContentValue) : field.default),
    [draft]
  );

  const setValue = useCallback((field: Field, value: ContentValue) => {
    setDraft((current) => {
      const next = { ...current };
      if (sameValue(value, field.default)) delete next[field.key];
      else next[field.key] = value;
      return next;
    });
  }, []);

  const dirty = !sameValue(
    Object.fromEntries(Object.entries(draft).sort(([a], [b]) => a.localeCompare(b))) as never,
    Object.fromEntries(Object.entries(saved).sort(([a], [b]) => a.localeCompare(b))) as never
  );

  const editedCount = useMemo(
    () =>
      Object.fromEntries(
        SITE_PAGES.map((page) => [page.id, pageKeys(page).filter((key) => key in draft).length])
      ) as Record<string, number>,
    [draft]
  );

  const page = SITE_PAGES.find((entry) => entry.id === pageId) ?? SITE_PAGES[0]!;

  const save = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const data = await sendJson<{ overrides: ContentOverrides; updatedAt: string }>(
        '/api/admin/site-content',
        'PUT',
        { overrides: draft }
      );
      setSaved(data.overrides);
      setDraft(data.overrides);
      setUpdatedAt(data.updatedAt);
      setNotice('Saved. Visitors see the new wording on their next page load.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  const resetPage = () => {
    if (!window.confirm(`Put every field on “${page.label}” back to the default wording?`)) return;
    setDraft((current) => {
      const next = { ...current };
      for (const key of pageKeys(page)) delete next[key];
      return next;
    });
  };

  if (loading) {
    return (
      <AdminPage>
        <AdminSettingsSkeleton />
      </AdminPage>
    );
  }

  return (
    <AdminPage>
      <div className="flex flex-col gap-1">
        <Typography type="h4" weight="normal">
          Site content
        </Typography>
        <Typography type="body-sm" color="muted">
          The wording on the public pages. Text only: layout, icons, images, links, package cards, and forms stay as they are.
          {updatedAt ? ` Last changed ${formatAdminDate(updatedAt)}.` : ''}
        </Typography>
      </div>

      {schemaMissing ? <SchemaMissing file="supabase/038_app_settings.sql" /> : null}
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

      <div
        className={`grid gap-6 ${
          showPreview
            ? 'lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-8 xl:grid-cols-[11rem_minmax(0,1fr)_minmax(0,1.15fr)]'
            : 'lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10'
        }`}
      >
        <nav aria-label="Pages" className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
          {SITE_PAGES.map((entry) => {
            const active = entry.id === page.id;
            const count = editedCount[entry.id] ?? 0;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => setPageId(entry.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex shrink-0 items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                  active ? 'bg-foreground/8 text-foreground' : 'text-muted hover:bg-foreground/5 hover:text-foreground'
                }`}
              >
                <span>{entry.label}</span>
                {count > 0 ? (
                  <span className="rounded-full bg-primary/15 px-1.5 text-xs tabular-nums text-primary">{count}</span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className={`flex min-w-0 flex-col gap-8 pb-24 ${showPreview ? '' : 'max-w-3xl'}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <Typography type="h5" weight="normal">
                {page.label}
              </Typography>
              <Typography type="body-sm" color="muted">
                {page.description}
              </Typography>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden xl:block">
              <Button size="sm" variant={showPreview ? 'secondary' : 'ghost'} onPress={() => setShowPreview((on) => !on)}>
                {showPreview ? 'Hide preview' : 'Show preview'}
              </Button>
              </span>
              {(editedCount[page.id] ?? 0) > 0 ? (
                <Button size="sm" variant="ghost" onPress={resetPage}>
                  Reset page
                </Button>
              ) : null}
              <Link
                href={page.path}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm text-muted transition-colors hover:bg-foreground/5 hover:text-foreground"
              >
                Open page
                <HugeiconsIcon icon={ArrowUpRight01Icon} size={14} strokeWidth={1.75} />
              </Link>
            </div>
          </div>

          {page.sections.map((section) => (
            <section key={section.title} className="flex flex-col">
              <div className="flex flex-col gap-0.5 border-b border-border pb-3">
                <Typography type="body" className="font-medium">
                  {section.title}
                </Typography>
                {section.description ? (
                  <Typography type="body-xs" color="muted">
                    {section.description}
                  </Typography>
                ) : null}
              </div>
              <div className="flex flex-col divide-y divide-border">
                {section.fields.map((field) => (
                  <FieldRow
                    key={field.key}
                    field={field}
                    value={valueOf(field)}
                    edited={field.key in draft}
                    onChange={(value) => setValue(field, value)}
                    onReset={() =>
                      setDraft((current) => {
                        const next = { ...current };
                        delete next[field.key];
                        return next;
                      })
                    }
                  />
                ))}
              </div>
            </section>
          ))}
        </div>

        {showPreview ? (
          <aside aria-label="Preview" className="hidden xl:block">
            <div className="sticky top-4 h-[calc(100vh-9rem)]">
              <SitePreview path={page.path} draft={draft} />
            </div>
          </aside>
        ) : null}
      </div>

      <div
        data-open={dirty}
        className="help-panel sticky bottom-5 z-30 mx-auto flex w-full max-w-xl items-center gap-3 rounded-2xl border border-border bg-background py-2.5 pr-2.5 pl-4 shadow-[0_18px_40px_-20px_rgba(15,23,42,0.45)] [transform-origin:bottom_center]"
      >
        <span className="min-w-0 flex-1 truncate text-sm">You have unsaved changes</span>
        <Button size="sm" variant="ghost" onPress={() => setDraft(saved)} isDisabled={saving}>
          Discard
        </Button>
        <Button
          size="sm"
          variant="primary"
          isPending={saving}
          isDisabled={!dirty || saving || schemaMissing}
          onPress={() => void save()}
        >
          Save changes
        </Button>
      </div>
    </AdminPage>
  );
}