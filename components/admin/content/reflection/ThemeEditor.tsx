'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Table } from '@heroui/react';
import { AdminEditorSkeleton } from '@/components/admin/AdminLoaders';
import { BuilderShell } from '../BuilderShell';
import { Toast } from '../shared/Toast';
import { CatalogTitle, ContentDirectory } from '../shared/ContentDirectory';
import { TableRowActions } from '../shared/TableRowActions';
import FieldSelect from '@/components/ui/FieldSelect';
import { Field, inputClass, PlusIcon, primaryButtonClass, secondaryButtonClass } from '../assessments/fields';

type Clarifier = {
  id: string;
  clarifierKey: string;
  body: string;
  allowsCustom: boolean;
  displayOrder: number;
  enabled: boolean;
  locale: string;
};

type Theme = {
  id: string;
  themeKey: string;
  label: string;
  locale: string;
  displayOrder: number;
  enabled: boolean;
  clarifiers: Clarifier[];
};

const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'fr', label: 'French' },
  { value: 'hi', label: 'Hindi' },
  { value: 'tl', label: 'Tagalog' },
];

function languageName(code: string) {
  return LANGUAGES.find((language) => language.value === code)?.label ?? code;
}

export function ThemeEditor({ themeId }: { themeId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const locale = searchParams.get('locale')?.trim() || 'en';
  const [theme, setTheme] = useState<Theme | null>(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [lineLocale, setLineLocale] = useState('en');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [fields, setFields] = useState({
    themeKey: '',
    label: '',
    locale: 'en',
    displayOrder: '1',
    enabled: false,
  });

  const load = useCallback(async () => {
    const response = await fetch(`/api/admin/reflection-themes?locale=${encodeURIComponent(locale)}`, {
      credentials: 'same-origin',
    });
    const body = (await response.json()) as { themes?: Theme[]; error?: string };
    if (!response.ok) {
      setMessage(body.error || 'This theme could not be loaded.');
      setTheme(null);
      return;
    }
    const found = (body.themes ?? []).find((item) => item.id === themeId) ?? null;
    setTheme(found);
    setMessage(found ? '' : 'That theme is not in this language.');
    if (found) {
      setFields({
        themeKey: found.themeKey,
        label: found.label,
        locale: found.locale,
        displayOrder: String(found.displayOrder),
        enabled: found.enabled,
      });
    }
  }, [locale, themeId]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (payload: Record<string, unknown>) => {
    setSaving(true);
    try {
      const response = await fetch('/api/admin/reflection-themes', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) {
        setToast({ message: body.error || 'That change could not be saved.', type: 'error' });
        return false;
      }
      setToast({ message: 'Saved.', type: 'success' });
      return true;
    } finally {
      setSaving(false);
    }
  };

  const saveTheme = async () => {
    const nextLocale = fields.locale.trim() || 'en';
    const ok = await save({
      kind: 'theme',
      id: themeId,
      themeKey: fields.themeKey,
      label: fields.label,
      locale: nextLocale,
      displayOrder: Number(fields.displayOrder),
      enabled: fields.enabled,
    });
    if (!ok) return;
    if (nextLocale !== locale) {
      router.replace(`/content/reflection-themes/${themeId}?locale=${encodeURIComponent(nextLocale)}`);
      return;
    }
    await load();
  };

  const editing = theme?.clarifiers.find((clarifier) => clarifier.id === editingId) ?? null;

  if (!theme) {
    return (
      <BuilderShell title="Theme">
        {message ? <p className="text-sm text-muted">{message}</p> : <AdminEditorSkeleton />}
      </BuilderShell>
    );
  }

  return (
    <BuilderShell
      title={fields.label || theme.label}
      detail={
        <span className="inline-flex items-center gap-2 text-sm text-muted">
          <span className={`size-1.5 rounded-full ${fields.enabled ? 'bg-foreground' : 'bg-foreground/25'}`} />
          {fields.enabled ? 'Published' : 'Draft'}
        </span>
      }
      actions={
        <button type="button" className={primaryButtonClass} disabled={saving} onClick={() => void saveTheme()}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      }
    >
      <div className="flex flex-col gap-10">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Short name">
            <input
              value={fields.themeKey}
              onChange={(event) => setFields((current) => ({ ...current, themeKey: event.target.value }))}
              className={inputClass}
            />
          </Field>
          <Field label="Name people see">
            <input
              value={fields.label}
              onChange={(event) => setFields((current) => ({ ...current, label: event.target.value }))}
              className={inputClass}
            />
          </Field>
          <FieldSelect
            label="Language"
            placeholder="Language"
            selectedKey={fields.locale}
            onChange={(key) => setFields((current) => ({ ...current, locale: key }))}
            items={LANGUAGES.map((language) => ({ id: language.value, name: language.label }))}
          />
          <Field label="Place">
            <input
              type="number"
              value={fields.displayOrder}
              onChange={(event) => setFields((current) => ({ ...current, displayOrder: event.target.value }))}
              className={inputClass}
            />
          </Field>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              checked={fields.enabled}
              onChange={(event) => setFields((current) => ({ ...current, enabled: event.target.checked }))}
            />
            Published
          </label>
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex justify-end">
            <button
              type="button"
              className={`${secondaryButtonClass} inline-flex items-center gap-2 whitespace-nowrap`}
              onClick={() =>
                void save({
                  kind: 'clarifier',
                  themeId: theme.id,
                  clarifierKey: `STATEMENT_${theme.clarifiers.length + 1}`,
                  body: 'New clarifying statement',
                  locale: theme.locale,
                  displayOrder: theme.clarifiers.length + 1,
                  enabled: true,
                  allowsCustom: false,
                }).then((ok) => {
                  if (ok) void load();
                })
              }
            >
              <PlusIcon />
              Add line
            </button>
          </div>
          <ContentDirectory>
            <Table variant="secondary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Lines">
                  <Table.Header>
                    <Table.Column isRowHeader>Line</Table.Column>
                    <Table.Column>Short name</Table.Column>
                    <Table.Column>Language</Table.Column>
                    <Table.Column>Status</Table.Column>
                    <Table.Column>Actions</Table.Column>
                  </Table.Header>
                  <Table.Body renderEmptyState={() => 'No lines yet.'}>
                    {theme.clarifiers.map((clarifier) => (
                      <Table.Row key={clarifier.id} id={clarifier.id}>
                        <Table.Cell>
                          <CatalogTitle
                            title={clarifier.body}
                            onOpen={() => {
                              setLineLocale(clarifier.locale);
                              setEditingId(clarifier.id);
                            }}
                          />
                        </Table.Cell>
                        <Table.Cell>{clarifier.clarifierKey}</Table.Cell>
                        <Table.Cell>{languageName(clarifier.locale)}</Table.Cell>
                        <Table.Cell>{clarifier.enabled ? 'Published' : 'Draft'}</Table.Cell>
                        <Table.Cell>
                          <TableRowActions
                            name={clarifier.body}
                            onEdit={() => {
                              setLineLocale(clarifier.locale);
                              setEditingId(clarifier.id);
                            }}
                          />
                        </Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
          </ContentDirectory>

          {editing ? (
            <form
              key={editing.id}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2"
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                void save({
                  kind: 'clarifier',
                  id: editing.id,
                  themeId: theme.id,
                  clarifierKey: String(form.get('clarifierKey') ?? ''),
                  body: String(form.get('body') ?? ''),
                  locale: String(form.get('locale') ?? theme.locale),
                  displayOrder: Number(form.get('displayOrder')),
                  enabled: form.get('enabled') === 'on',
                  allowsCustom: form.get('allowsCustom') === 'on',
                }).then((ok) => {
                  if (ok) void load();
                });
              }}
            >
              <Field label="Line people read" className="sm:col-span-2">
                <textarea name="body" defaultValue={editing.body} className={`${inputClass} min-h-16`} />
              </Field>
              <Field label="Short name">
                <input name="clarifierKey" defaultValue={editing.clarifierKey} className={inputClass} />
              </Field>
              <input type="hidden" name="locale" value={lineLocale} />
              <FieldSelect
                label="Language"
                placeholder="Language"
                selectedKey={lineLocale}
                onChange={setLineLocale}
                items={LANGUAGES.map((language) => ({ id: language.value, name: language.label }))}
              />
              <Field label="Place">
                <input name="displayOrder" type="number" defaultValue={editing.displayOrder} className={inputClass} />
              </Field>
              <div className="flex flex-col gap-2 text-sm sm:col-span-2">
                <label className="flex items-center gap-2">
                  <input name="enabled" type="checkbox" defaultChecked={editing.enabled} />
                  Published
                </label>
                <label className="flex items-center gap-2">
                  <input name="allowsCustom" type="checkbox" defaultChecked={editing.allowsCustom} />
                  The person writes their own line
                </label>
              </div>
              <div>
                <button type="submit" className={primaryButtonClass} disabled={saving}>
                  Save line
                </button>
              </div>
            </form>
          ) : null}
        </div>
      </div>
      {toast ? <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} /> : null}
    </BuilderShell>
  );
}
