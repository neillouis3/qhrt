import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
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
import type { AssessmentDefinition, Workbook } from '@/lib/assessments';
import { PlusIcon, primaryButtonClass } from './fields';

async function send(method: string, body: unknown): Promise<string | null> {
  const res = await fetch('/api/admin/workbooks', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (res.ok) return null;
  const json = await res.json().catch(() => ({}));
  return json.error ?? 'Request failed';
}

export function WorkbooksTab({
  showToast,
}: {
  showToast: (msg: string, type: 'success' | 'error') => void;
}) {
  const router = useRouter();
  const [workbooks, setWorkbooks] = useState<Workbook[]>([]);
  const [assessments, setAssessments] = useState<AssessmentDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const actor = useAdminActor();
  const canDelete = actor?.tier !== 1;

  const fetchData = useCallback(async () => {
    try {
      const [wRes, aRes] = await Promise.all([
        fetch('/api/admin/workbooks'),
        fetch('/api/admin/assessments'),
      ]);
      const [wJson, aJson] = await Promise.all([wRes.json(), aRes.json()]);
      if (!wRes.ok) throw new Error(wJson.error);
      setWorkbooks(wJson.workbooks ?? []);
      if (aRes.ok) setAssessments(aJson.assessments ?? []);
    } catch {
      showToast('Failed to load workbooks', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleToggleActive = async (w: Workbook) => {
    const error = await send('PATCH', { id: w.id, is_active: !w.is_active });
    if (error) showToast(error, 'error');
    fetchData();
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    const error = await send('DELETE', { id: confirmDelete });
    setConfirmDelete(null);
    if (error) {
      showToast(error, 'error');
      return;
    }
    showToast('Workbook deleted', 'success');
    fetchData();
  };

  const linkedCount = (id: string) =>
    assessments.filter((assessment) =>
      assessment.outcomes.some((outcome) => outcome.workbookIds.includes(id))
    ).length;

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return workbooks;
    return workbooks.filter(
      (item) =>
        item.title.toLowerCase().includes(term) ||
        item.url.toLowerCase().includes(term) ||
        (item.description ?? '').toLowerCase().includes(term)
    );
  }, [workbooks, search]);

  return (
    <ContentErrorBoundary fallbackTitle="Guides failed to load">
      <div className="flex flex-col gap-4">
        <AdminNotice
          id="guides-link"
          title="Guides open after a result"
          detail="Link a guide from a questionnaire result so members can continue."
          actionLabel="Add guide"
          href="/content/workbooks/new"
        />
        <CatalogBar
          search={<SearchBox placeholder="Search guides" onSearch={setSearch} />}
          action={
            <button
              type="button"
              onClick={() => router.push('/content/workbooks/new')}
              className={`${primaryButtonClass} flex shrink-0 items-center gap-2`}
            >
              <PlusIcon />
              Add guide
            </button>
          }
        />

        {loading ? (
          <AdminTableSkeleton toolbar={false} rows={6} />
        ) : (
          <ContentDirectory>
          <Table variant="secondary">
            <Table.ScrollContainer>
              <Table.Content aria-label="Guides">
                <Table.Header>
                  <Table.Column isRowHeader>Guide</Table.Column>
                  <Table.Column>Opens</Table.Column>
                  <Table.Column>Used in</Table.Column>
                  <Table.Column>Status</Table.Column>
                  <Table.Column>Actions</Table.Column>
                </Table.Header>
                <Table.Body renderEmptyState={() => 'No guides yet.'}>
                  {rows.map((w) => {
                    const used = linkedCount(w.id);
                    const open = () => router.push(`/content/workbooks/${w.id}`);
                    return (
                      <Table.Row key={w.id} id={w.id}>
                        <Table.Cell>
                          <CatalogTitle title={w.title} detail={w.description ?? undefined} onOpen={open} />
                        </Table.Cell>
                        <Table.Cell>
                          <span className="block max-w-xs truncate text-sm text-muted">{w.url}</span>
                        </Table.Cell>
                        <Table.Cell>
                          {used === 0 ? (
                            <span className="text-muted">Not used yet</span>
                          ) : used === 1 ? (
                            '1 questionnaire'
                          ) : (
                            `${used} questionnaires`
                          )}
                        </Table.Cell>
                        <Table.Cell>
                          <div className="flex items-center gap-3">
                            <span className="text-sm">{w.is_active ? 'Published' : 'Draft'}</span>
                            <Toggle
                              label={w.is_active ? `Unpublish ${w.title}` : `Publish ${w.title}`}
                              checked={w.is_active}
                              onChange={() => handleToggleActive(w)}
                            />
                          </div>
                        </Table.Cell>
                        <Table.Cell>
                          <TableRowActions
                            name={w.title}
                            onEdit={open}
                            onDelete={canDelete ? () => setConfirmDelete(w.id) : undefined}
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
          onConfirm={handleDelete}
          title="Delete guide"
          message="Delete this guide? A questionnaire that still points to it will block the delete."
          confirmLabel="Delete"
        />
      </div>
    </ContentErrorBoundary>
  );
}
