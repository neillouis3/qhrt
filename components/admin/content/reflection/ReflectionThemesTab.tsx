'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Table, Typography } from '@heroui/react';
import { AdminNotice } from '@/components/admin/AdminNotice';
import { CatalogBar, CatalogTitle, ContentDirectory } from '../shared/ContentDirectory';
import { SearchBox } from '../shared/SearchBox';
import { Toggle } from '../shared/Toggle';
import { TableRowActions } from '../shared/TableRowActions';
import { PlusIcon, primaryButtonClass } from '../assessments/fields';

type Clarifier = {
  id: string;
  clarifierKey: string;
  body: string;
  allowsCustom: boolean;
  displayOrder: number;
  enabled: boolean;
  locale: string;
};

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  fr: 'French',
  hi: 'Hindi',
  tl: 'Tagalog',
};

function languageName(code: string) {
  return LANGUAGE_NAMES[code] ?? code;
}

type Theme = {
  id: string;
  themeKey: string;
  label: string;
  locale: string;
  displayOrder: number;
  enabled: boolean;
  clarifiers: Clarifier[];
};

export function ReflectionThemesTab({
  showToast,
}: {
  showToast: (message: string, type: 'success' | 'error') => void;
}) {
  const [themes, setThemes] = useState<Theme[]>([]);
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const router = useRouter();

  const load = useCallback(async () => {
    const response = await fetch('/api/admin/reflection-themes', {
      credentials: 'same-origin',
    });
    const body = (await response.json()) as { themes?: Theme[]; error?: string };
    if (!response.ok) {
      setMessage(body.error || 'Themes could not be loaded.');
      setThemes([]);
      return;
    }
    setMessage('');
    setThemes(body.themes ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openTheme = (theme: Theme) => {
    router.push(`/content/reflection-themes/${theme.id}?locale=${encodeURIComponent(theme.locale)}`);
  };

  const save = async (payload: Record<string, unknown>, openAfter = false) => {
    const response = await fetch('/api/admin/reflection-themes', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = (await response.json()) as { error?: string; theme?: { id: string; locale: string } };
    if (!response.ok) {
      showToast(body.error || 'That change could not be saved.', 'error');
      return;
    }
    showToast('Saved.', 'success');
    if (openAfter && body.theme?.id) {
      router.push(`/content/reflection-themes/${body.theme.id}?locale=${encodeURIComponent(body.theme.locale || 'en')}`);
      return;
    }
    await load();
  };

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return themes;
    return themes.filter(
      (theme) =>
        theme.label.toLowerCase().includes(term) ||
        theme.themeKey.toLowerCase().includes(term) ||
        theme.locale.toLowerCase().includes(term)
    );
  }, [themes, search]);

  return (
    <div className="flex flex-col gap-4">
      <AdminNotice
        id="themes-lines"
        title="A theme is what the reflection is about"
        detail="The lines under a theme are what people read before they speak."
        actionLabel="Add theme"
        onAction={() =>
          void save(
            {
              kind: 'theme',
              themeKey: `NEW_THEME_${themes.length + 1}`,
              label: 'New theme',
              locale: 'en',
              displayOrder: themes.length + 1,
              enabled: false,
            },
            true
          )
        }
      />
      <CatalogBar
        search={<SearchBox placeholder="Search themes" onSearch={setSearch} />}
        action={
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              className={`${primaryButtonClass} inline-flex shrink-0 items-center gap-2 whitespace-nowrap`}
              onClick={() =>
                void save(
                  {
                    kind: 'theme',
                    themeKey: `NEW_THEME_${themes.length + 1}`,
                    label: 'New theme',
                    locale: 'en',
                    displayOrder: themes.length + 1,
                    enabled: false,
                  },
                  true
                )
              }
            >
              <PlusIcon />
              Add theme
            </button>
          </div>
        }
      />
      {message ? <Typography type="body-sm" color="muted">{message}</Typography> : null}
      <ContentDirectory>
        <Table variant="secondary">
          <Table.ScrollContainer>
            <Table.Content aria-label="Reflection themes">
              <Table.Header>
                <Table.Column isRowHeader>Theme</Table.Column>
                <Table.Column>Short name</Table.Column>
                <Table.Column>Language</Table.Column>
                <Table.Column>Lines</Table.Column>
                <Table.Column>Status</Table.Column>
                <Table.Column>Actions</Table.Column>
              </Table.Header>
              <Table.Body renderEmptyState={() => 'No themes yet.'}>
                {rows.map((theme) => (
                  <Table.Row key={theme.id} id={theme.id}>
                    <Table.Cell>
                      <CatalogTitle title={theme.label} onOpen={() => openTheme(theme)} />
                    </Table.Cell>
                    <Table.Cell>{theme.themeKey}</Table.Cell>
                    <Table.Cell>{languageName(theme.locale)}</Table.Cell>
                    <Table.Cell>
                      {theme.clarifiers.length === 1 ? '1 line' : `${theme.clarifiers.length} lines`}
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex items-center gap-3">
                      <span className="text-sm">{theme.enabled ? 'Published' : 'Draft'}</span>
                      <Toggle
                        label={theme.enabled ? `Unpublish ${theme.label}` : `Publish ${theme.label}`}
                        checked={theme.enabled}
                        onChange={() =>
                          void save({
                            kind: 'theme',
                            id: theme.id,
                            themeKey: theme.themeKey,
                            label: theme.label,
                            locale: theme.locale,
                            displayOrder: theme.displayOrder,
                            enabled: !theme.enabled,
                          })
                        }
                      />
                      </div>
                    </Table.Cell>
                    <Table.Cell>
                      <TableRowActions name={theme.label} onEdit={() => openTheme(theme)} />
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Content>
          </Table.ScrollContainer>
        </Table>
      </ContentDirectory>
    </div>
  );
}
