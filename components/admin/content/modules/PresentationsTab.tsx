'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Table } from '@heroui/react';
import { AdminTableSkeleton } from '@/components/admin/AdminLoaders';
import { AdminNotice } from '@/components/admin/AdminNotice';
import { useAdminActor } from '@/components/admin/useAdminActor';
import ContentErrorBoundary from '@/components/admin/ContentErrorBoundary';
import { CatalogBar, CatalogTitle, ContentDirectory } from '../shared/ContentDirectory';
import { ConfirmModal } from '../shared/ConfirmModal';
import { SearchBox } from '../shared/SearchBox';
import { Toggle } from '../shared/Toggle';
import { TableRowActions } from '../shared/TableRowActions';
import { CreateModuleModal } from './CreateModuleModal';
import { PickModuleModal } from './PickModuleModal';
import { PlusIcon, primaryButtonClass, secondaryButtonClass } from '../assessments/fields';
import type { LearningModule, ModuleLesson } from '@/lib/modules';
import { isReflectionLesson } from '@/lib/modules';

type PresentationRow = {
  lesson: ModuleLesson;
  module: LearningModule;
};

export function PresentationsTab({
  showToast,
}: {
  showToast: (msg: string, type: 'success' | 'error') => void;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const draftsOnly = searchParams.get('drafts') === '1';
  const [modules, setModules] = useState<LearningModule[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<PresentationRow | null>(null);
  const [pickingModule, setPickingModule] = useState(false);
  const [creatingModule, setCreatingModule] = useState(false);
  const actor = useAdminActor();
  const canDelete = actor?.tier !== 1;

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const response = await fetch('/api/admin/modules');
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Failed to load presentations');
      setModules(body.modules ?? []);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load presentations';
      setLoadError(message);
      showToast(message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const presentations = useMemo(() => {
    const rows: PresentationRow[] = [];
    for (const module of modules) {
      for (const lesson of module.lessons) {
        if (lesson.kind === 'presentation' && !isReflectionLesson(lesson.steps)) rows.push({ lesson, module });
      }
    }
    return rows;
  }, [modules]);

  const orderedModules = useMemo(
    () => [...modules].sort((a, b) => a.displayOrder - b.displayOrder),
    [modules]
  );

  const rows = useMemo(() => {
    const base = draftsOnly ? presentations.filter((row) => !row.lesson.isActive) : presentations;
    const term = search.trim().toLowerCase();
    if (!term) return base;
    return base.filter(
      (row) =>
        row.lesson.title.toLowerCase().includes(term) ||
        row.module.title.toLowerCase().includes(term)
    );
  }, [presentations, search, draftsOnly]);

  const openNew = (moduleId: string) => {
    router.push(`/content/modules/${moduleId}/lessons/new?type=presentation`);
  };

  const startPresentation = () => {
    if (orderedModules.length === 0) {
      setCreatingModule(true);
      return;
    }
    if (orderedModules.length === 1) {
      openNew(orderedModules[0]!.id);
      return;
    }
    setPickingModule(true);
  };

  const toggleShown = async (row: PresentationRow) => {
    const { lesson } = row;
    const response = await fetch('/api/admin/modules/lessons', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: lesson.id,
        title: lesson.title,
        description: lesson.description ?? '',
        kind: 'presentation',
        isActive: !lesson.isActive,
        steps: lesson.steps,
      }),
    });
    if (!response.ok) showToast('Could not update that presentation.', 'error');
    await load();
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    const response = await fetch('/api/admin/modules/lessons', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: confirmDelete.lesson.id }),
    });
    setConfirmDelete(null);
    if (!response.ok) {
      showToast('Could not delete that presentation.', 'error');
      return;
    }
    showToast('Presentation deleted', 'success');
    await load();
  };

  return (
    <ContentErrorBoundary fallbackTitle="Presentations failed to load">
      <div className="flex flex-col gap-4">
        <AdminNotice
          id="presentations-module"
          title="A presentation belongs to a module"
          detail="Pick the module first, then the slides open in the editor."
          actionLabel="Add presentation"
          onAction={startPresentation}
        />
        <CatalogBar
          search={<SearchBox placeholder="Search presentations" onSearch={setSearch} />}
          action={
            <button
              type="button"
              onClick={startPresentation}
              className={`${primaryButtonClass} flex shrink-0 items-center gap-2`}
            >
              <PlusIcon />
              Add presentation
            </button>
          }
        />

        {draftsOnly ? (
          <p className="mb-3 text-sm text-muted">
            Showing drafts.{' '}
            <button
              type="button"
              className="underline"
              onClick={() => {
                const params = new URLSearchParams(searchParams.toString());
                params.delete('drafts');
                router.push(`/content?${params.toString()}`);
              }}
            >
              Show all
            </button>
          </p>
        ) : null}

        {loading ? (
          <AdminTableSkeleton toolbar={false} rows={6} />
        ) : loadError ? (
          <div className="rounded-lg bg-danger/10 p-6">
            <p className="text-sm font-medium text-danger">Couldn&apos;t load presentations</p>
            <p className="mt-2 text-sm text-muted">{loadError}</p>
            <button
              type="button"
              className={`${secondaryButtonClass} mt-4`}
              onClick={() => {
                setLoading(true);
                void load();
              }}
            >
              Retry
            </button>
          </div>
        ) : (
          <ContentDirectory>
            <Table variant="secondary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Presentations">
                  <Table.Header>
                    <Table.Column isRowHeader>Presentation</Table.Column>
                    <Table.Column>Module</Table.Column>
                    <Table.Column>Slides</Table.Column>
                    <Table.Column>Status</Table.Column>
                    <Table.Column>Actions</Table.Column>
                  </Table.Header>
                  <Table.Body renderEmptyState={() => (draftsOnly ? 'No drafts.' : 'No presentations yet.')}>
                    {rows.map((row) => {
                      const slides = row.lesson.steps.length;
                      const open = () =>
                        router.push(`/content/modules/${row.module.id}/lessons/${row.lesson.id}`);
                      return (
                        <Table.Row key={row.lesson.id} id={row.lesson.id}>
                          <Table.Cell>
                            <CatalogTitle title={row.lesson.title} onOpen={open} />
                          </Table.Cell>
                          <Table.Cell>{row.module.title}</Table.Cell>
                          <Table.Cell>
                            {slides === 1 ? '1 slide' : `${slides} slides`}
                            {row.lesson.minutes > 0 ? (
                              <span className="text-muted">, {row.lesson.minutes} min</span>
                            ) : null}
                          </Table.Cell>
                          <Table.Cell>
                            <div className="flex items-center gap-3">
                              <span className="text-sm">{row.lesson.isActive ? 'Published' : 'Draft'}</span>
                              <Toggle
                                label={row.lesson.isActive ? `Unpublish ${row.lesson.title}` : `Publish ${row.lesson.title}`}
                                checked={row.lesson.isActive}
                                onChange={() => void toggleShown(row)}
                              />
                            </div>
                          </Table.Cell>
                          <Table.Cell>
                            <TableRowActions
                              name={row.lesson.title}
                              onEdit={open}
                              onPreview={() =>
                                window.open(
                                  `/modules/${row.module.slug}/${row.lesson.position}?preview=1`,
                                  '_blank',
                                  'noopener'
                                )
                              }
                              onDelete={canDelete ? () => setConfirmDelete(row) : undefined}
                            />
                          </Table.Cell>
                        </Table.Row>
                      );
                    })}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
          </ContentDirectory>
        )}

        <ConfirmModal
          isOpen={!!confirmDelete}
          onClose={() => setConfirmDelete(null)}
          onConfirm={() => void handleDelete()}
          title="Delete presentation"
          message={`Delete “${confirmDelete?.lesson.title ?? ''}”? It is removed from ${confirmDelete?.module.title ?? 'its module'}.`}
          confirmLabel="Delete"
        />

        <PickModuleModal
          isOpen={pickingModule}
          modules={orderedModules}
          onClose={() => setPickingModule(false)}
          onPick={(id) => {
            setPickingModule(false);
            openNew(id);
          }}
          onNew={() => {
            setPickingModule(false);
            setCreatingModule(true);
          }}
        />
        <CreateModuleModal
          isOpen={creatingModule}
          onClose={() => setCreatingModule(false)}
          onFinish={(id) => {
            setCreatingModule(false);
            openNew(id);
          }}
        />
      </div>
    </ContentErrorBoundary>
  );
}
