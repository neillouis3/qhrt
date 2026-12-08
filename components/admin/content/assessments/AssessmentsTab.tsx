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
import type { AssessmentDefinition } from '@/lib/assessments';
import type { LearningModule } from '@/lib/modules';
import { CreateModuleModal } from '../modules/CreateModuleModal';
import { PickModuleModal } from '../modules/PickModuleModal';
import { PlusIcon, primaryButtonClass, secondaryButtonClass } from './fields';
import { newQuestionnairePath } from './wizard';

const METHOD_LABELS: Record<AssessmentDefinition['scoring_method'], string> = {
  sum: 'Total',
  mean: 'Average',
  top_category: 'Category',
};

export function AssessmentsTab({
  showToast,
}: {
  showToast: (msg: string, type: 'success' | 'error') => void;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const draftsOnly = searchParams.get('drafts') === '1';
  const [assessments, setAssessments] = useState<AssessmentDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<AssessmentDefinition | null>(null);
  const [search, setSearch] = useState('');
  const [modules, setModules] = useState<LearningModule[]>([]);
  const [pickingModule, setPickingModule] = useState(false);
  const [creatingModule, setCreatingModule] = useState(false);
  const actor = useAdminActor();
  const canDelete = actor?.tier !== 1;

  const fetchData = useCallback(async () => {
    setLoadError(null);
    try {
      const [aRes, mRes] = await Promise.all([fetch('/api/admin/assessments'), fetch('/api/admin/modules')]);
      const aJson = await aRes.json();
      const mJson = await mRes.json().catch(() => ({}));
      if (!aRes.ok) throw new Error(aJson.error || 'Failed to load questionnaires');
      setAssessments(aJson.assessments ?? []);
      if (mRes.ok) setModules(mJson.modules ?? []);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load questionnaires';
      setLoadError(message);
      showToast(message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleToggleActive = async (a: AssessmentDefinition) => {
    const res = await fetch('/api/admin/assessments', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: a.id, is_active: !a.is_active }),
    });
    if (!res.ok) showToast('Failed to update the questionnaire', 'error');
    fetchData();
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    const res = await fetch('/api/admin/assessments', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: confirmDelete.id }),
    });
    setConfirmDelete(null);
    if (!res.ok) {
      showToast('Failed to delete the questionnaire', 'error');
      return;
    }
    showToast('Questionnaire deleted', 'success');
    fetchData();
  };

  const orderedModules = useMemo(
    () => [...modules].sort((a, b) => a.displayOrder - b.displayOrder),
    [modules]
  );

  const openNew = (moduleId: string) => {
    router.push(newQuestionnairePath(moduleId));
  };

  const startQuestionnaire = () => {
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

  const rows = useMemo(() => {
    const base = draftsOnly ? assessments.filter((item) => !item.is_active) : assessments;
    const term = search.trim().toLowerCase();
    if (!term) return base;
    return base.filter(
      (item) =>
        item.title.toLowerCase().includes(term) ||
        item.slug.toLowerCase().includes(term) ||
        (item.description ?? '').toLowerCase().includes(term)
    );
  }, [assessments, search, draftsOnly]);

  return (
    <ContentErrorBoundary fallbackTitle="Questionnaires failed to load">
      <div className="flex flex-col gap-4">
        <AdminNotice
          id="questionnaires-module"
          title="A questionnaire belongs to a module"
          detail="Questions and results are edited after you pick the module."
          actionLabel="Add questionnaire"
          onAction={startQuestionnaire}
        />
        <CatalogBar
          search={<SearchBox placeholder="Search questionnaires" onSearch={setSearch} />}
          action={
            <button
              type="button"
              onClick={startQuestionnaire}
              className={`${primaryButtonClass} flex shrink-0 items-center gap-2`}
            >
              <PlusIcon />
              Add questionnaire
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
            <p className="text-sm font-medium text-danger">Couldn&apos;t load questionnaires</p>
            <p className="mt-2 text-sm text-muted">{loadError}</p>
            <button
              type="button"
              className={`${secondaryButtonClass} mt-4`}
              onClick={() => {
                setLoading(true);
                fetchData();
              }}
            >
              Retry
            </button>
          </div>
        ) : (
          <ContentDirectory>
          <Table variant="secondary">
            <Table.ScrollContainer>
              <Table.Content aria-label="Questionnaires">
                <Table.Header>
                  <Table.Column isRowHeader>Questionnaire</Table.Column>
                  <Table.Column>Questions</Table.Column>
                  <Table.Column>How it scores</Table.Column>
                  <Table.Column>Results</Table.Column>
                  <Table.Column>Status</Table.Column>
                  <Table.Column>Actions</Table.Column>
                </Table.Header>
                <Table.Body
                  renderEmptyState={() => (draftsOnly ? 'No drafts.' : 'No questionnaires yet.')}
                >
                  {rows.map((a) => {
                    const workbookLinks = a.outcomes.reduce(
                      (sum, outcome) => sum + outcome.workbookIds.length,
                      0
                    );
                    const open = () => router.push(`/content/assessments/${a.id}`);
                    return (
                      <Table.Row key={a.id} id={a.id}>
                        <Table.Cell>
                          <CatalogTitle title={a.title} onOpen={open} />
                        </Table.Cell>
                        <Table.Cell>
                          {a.questions.length === 1 ? '1 question' : `${a.questions.length} questions`}
                        </Table.Cell>
                        <Table.Cell>{METHOD_LABELS[a.scoring_method]}</Table.Cell>
                        <Table.Cell>
                          <div className="flex flex-col">
                            <span>
                              {a.outcomes.length === 1 ? '1 result' : `${a.outcomes.length} results`}
                            </span>
                            <span className="text-xs text-muted">
                              {workbookLinks === 0
                                ? 'No guides linked'
                                : workbookLinks === 1
                                  ? '1 guide'
                                  : `${workbookLinks} guides`}
                            </span>
                          </div>
                        </Table.Cell>
                        <Table.Cell>
                          <div className="flex items-center gap-3">
                            <span className="text-sm">{a.is_active ? 'Published' : 'Draft'}</span>
                            <Toggle
                              label={a.is_active ? `Unpublish ${a.title}` : `Publish ${a.title}`}
                              checked={a.is_active}
                              onChange={() => handleToggleActive(a)}
                            />
                          </div>
                        </Table.Cell>
                        <Table.Cell>
                          <TableRowActions
                            name={a.title}
                            onEdit={open}
                            onPreview={() => window.open(`/assessments/${a.slug}?preview=1`, '_blank', 'noopener')}
                            onDelete={canDelete ? () => setConfirmDelete(a) : undefined}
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
        <ConfirmModal
          isOpen={!!confirmDelete}
          onClose={() => setConfirmDelete(null)}
          onConfirm={handleDelete}
          title="Delete questionnaire"
          message={`Delete “${confirmDelete?.title ?? ''}”? Saved answers for it will be removed too.`}
          confirmLabel="Delete"
        />
      </div>
    </ContentErrorBoundary>
  );
}
