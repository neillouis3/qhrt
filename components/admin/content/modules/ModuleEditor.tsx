'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Table } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Delete02Icon, DragDropVerticalIcon, PencilEdit02Icon } from '@hugeicons/core-free-icons';
import type { LearningModule, ModuleLesson } from '@/lib/modules';
import { newQuestionnairePath } from '../assessments/wizard';
import { chapterTypeLabel, publishState, slugify } from '@/lib/modules';
import {
  formatPublishTime,
  PublishMenuButton,
  PublishStatus,
  publishStatusText,
} from '../shared/PublishBar';
import { BadgeMedallion } from '@/components/user/AchievementBadge';
import { EditModuleModal } from './EditModuleModal';
import { ModulePreview } from './ModulePreview';
import { ChapterMakeTiles } from './ChapterMakeTiles';
import { AdminEditorSkeleton } from '@/components/admin/AdminLoaders';
import { useAdminActor } from '@/components/admin/useAdminActor';
import { BuilderShell } from '../BuilderShell';
import { ContentDirectory } from '../shared/ContentDirectory';
import { ConfirmModal } from '../shared/ConfirmModal';
import { Toast } from '../shared/Toast';
import { Toggle } from '../shared/Toggle';
import {
  Field,
  PlusIcon,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
  smallButtonClass,
} from '../assessments/fields';

export function ModuleEditor({ moduleId }: { moduleId: string }) {
  const router = useRouter();
  const actor = useAdminActor();
  const canDelete = actor?.tier !== 1;
  const isNew = moduleId === 'new';
  const [module, setModule] = useState<LearningModule | null>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragPoint, setDragPoint] = useState<{ x: number; y: number } | null>(null);
  const [drop, setDrop] = useState<{
    id: string;
    edge: 'before' | 'after';
    left: number;
    top: number;
    width: number;
  } | null>(null);
  const activeDrag = useRef<string | null>(null);
  const dropRef = useRef<{ id: string; edge: 'before' | 'after' } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const load = useCallback(async () => {
    if (isNew) return;
    const res = await fetch('/api/admin/modules');
    const json = await res.json();
    const found = (json.modules as LearningModule[] | undefined)?.find((item) => item.id === moduleId);
    if (!found) {
      router.replace('/content?tab=modules');
      return;
    }
    setModule(found);
    setTitle(found.title);
    setSlug(found.slug);
    setDescription(found.description ?? '');
    setIsActive(found.isActive);
    setLoading(false);
  }, [isNew, moduleId, router]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveModule = async () => {
    setSaving(true);
    const res = await fetch('/api/admin/modules', {
      method: isNew ? 'POST' : 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: isNew ? undefined : moduleId,
        title,
        slug,
        description,
        isActive,
      }),
    });
    const json = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setToast({ message: json.error ?? 'Could not save module', type: 'error' });
      return;
    }
    if (isNew && json.module?.id) {
      router.replace(`/content/modules/${json.module.id}`);
      return;
    }
    setToast({ message: 'Module saved', type: 'success' });
    await load();
  };

  const finishDrag = async () => {
    const sourceId = activeDrag.current;
    const target = dropRef.current;
    activeDrag.current = null;
    dropRef.current = null;
    setDraggingId(null);
    setDragPoint(null);
    setDrop(null);
    if (!sourceId || !target || !module) return;

    const from = module.lessons.findIndex((item) => item.id === sourceId);
    let to = module.lessons.findIndex((item) => item.id === target.id);
    if (from < 0 || to < 0) return;
    if (target.edge === 'after') to += 1;
    if (from < to) to -= 1;
    if (from === to) return;

    const next = [...module.lessons];
    const [moved] = next.splice(from, 1);
    if (!moved) return;
    next.splice(to, 0, moved);
    const lessons = next.map((item, index) => ({ ...item, position: index + 1 }));
    setModule({ ...module, lessons });

    const res = await fetch('/api/admin/modules/lessons', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order: lessons.map((item) => item.id) }),
    });
    if (!res.ok) {
      setToast({ message: 'Could not reorder chapter', type: 'error' });
      await load();
    }
  };

  const toggleLessonShown = async (item: ModuleLesson) => {
    if (!module) return;
    const isActive = !item.isActive;
    setModule({
      ...module,
      lessons: module.lessons.map((lesson) => (lesson.id === item.id ? { ...lesson, isActive } : lesson)),
    });
    const res = await fetch('/api/admin/modules/lessons', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id, isActive }),
    });
    if (!res.ok) {
      setToast({ message: 'Could not update chapter', type: 'error' });
      await load();
    }
  };

  const modulePublishAt = module?.publishAt ?? null;
  const moduleState = publishState({ isActive, publishAt: modulePublishAt });

  const publishModule = async (change: { isActive: boolean } | { publishAt: string }) => {
    const res = await fetch('/api/admin/modules', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: moduleId, ...change }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setToast({ message: json.error ?? 'Could not update module', type: 'error' });
      return;
    }
    setToast({
      message:
        'publishAt' in change
          ? `Scheduled for ${formatPublishTime(change.publishAt)}`
          : change.isActive
            ? 'Module is live'
            : 'Module hidden from members',
      type: 'success',
    });
    await load();
  };

  const togglePodcast = async (podcastEnabled: boolean) => {
    if (!module) return;
    setModule({ ...module, podcastEnabled });
    const res = await fetch('/api/admin/modules', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: module.id, podcastEnabled }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setModule({ ...module, podcastEnabled: !podcastEnabled });
      setToast({ message: json.error ?? 'Could not update podcast support', type: 'error' });
      return;
    }
    setToast({
      message: podcastEnabled ? 'Members can now listen to this module' : 'Removed from the Listen page',
      type: 'success',
    });
  };

  const deleteLesson = async (item: ModuleLesson) => {
    const res = await fetch('/api/admin/modules/lessons', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id }),
    });
    if (!res.ok) setToast({ message: 'Could not delete chapter', type: 'error' });
    else setToast({ message: 'Chapter deleted', type: 'success' });
    await load();
  };

  const draggedLesson = draggingId ? module?.lessons.find((item) => item.id === draggingId) : null;

  return (
    <BuilderShell
      title={isNew ? 'New module' : title || 'Module'}
      subtitle={
        isNew
          ? 'Name the module first. After it is created you can add chapters.'
          : description.trim() || undefined
      }
      actions={
        loading ? null : isNew ? (
          <button
            type="button"
            className={primaryButtonClass}
            disabled={saving || !title.trim()}
            onClick={() => void saveModule()}
          >
            Create module
          </button>
        ) : (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <span className="inline-flex items-center rounded-full bg-default/40 px-3 py-2">
              <PublishStatus text={publishStatusText({ state: moduleState, publishAt: modulePublishAt })} />
            </span>
            {moduleState !== 'draft' ? (
              <button
                type="button"
                className="rounded-full px-3 py-2 text-sm text-muted transition-colors hover:bg-default/40 hover:text-foreground"
                onClick={() => void publishModule({ isActive: false })}
              >
                Unpublish
              </button>
            ) : null}
            {moduleState !== 'live' ? (
              <PublishMenuButton
                label="Publish"
                onPublishNow={() => void publishModule({ isActive: true })}
                onSchedule={(iso) => void publishModule({ publishAt: iso })}
              />
            ) : null}
            {canDelete ? (
              <button
                type="button"
                aria-label="Delete module"
                className="grid size-9 place-items-center rounded-full bg-default/40 text-foreground transition-colors hover:bg-default/60"
                onClick={() => setConfirmDelete(true)}
              >
                <HugeiconsIcon icon={Delete02Icon} size={16} strokeWidth={1.75} />
              </button>
            ) : null}
            <button
              type="button"
              aria-label="Edit module"
              className="grid size-9 place-items-center rounded-full bg-primary text-white transition-opacity hover:opacity-90"
              onClick={() => setEditing(true)}
            >
              <HugeiconsIcon icon={PencilEdit02Icon} size={16} strokeWidth={1.75} />
            </button>
          </div>
        )
      }
    >
      {loading ? (
        <AdminEditorSkeleton />
      ) : (
        <div className="flex flex-col gap-6">
          {isNew ? (
            <section className="grid gap-4 rounded-lg bg-default/30 p-5 sm:grid-cols-2">
              <Field label="Title" required>
                <input
                  className={inputClass}
                  value={title}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    if (!slugTouched) setSlug(slugify(event.target.value));
                  }}
                />
              </Field>
              <Field label="Slug" hint="Used in the link. Lowercase words separated by hyphens.">
                <input
                  className={inputClass}
                  value={slug}
                  onChange={(event) => {
                    setSlugTouched(true);
                    setSlug(event.target.value);
                  }}
                />
              </Field>
              <Field label="Description" className="sm:col-span-2">
                <textarea
                  className={inputClass}
                  rows={3}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                />
              </Field>
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input type="checkbox" checked={isActive} onChange={(event) => setIsActive(event.target.checked)} />
                Visible to users
              </label>
            </section>
          ) : null}

          {!isNew && module ? (
            <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <section className="flex min-w-0 flex-col gap-4">
              {module.lessons.length > 0 ? (
                <div className="flex flex-wrap justify-end gap-2">
                  <Link
                    href={`/content/modules/${module.id}/lessons/new?type=guide`}
                    className={`${secondaryButtonClass} inline-flex items-center gap-2`}
                  >
                    <PlusIcon /> Practice
                  </Link>
                  <Link
                    href={newQuestionnairePath(module.id)}
                    className={`${secondaryButtonClass} inline-flex items-center gap-2`}
                  >
                    <PlusIcon /> Questionnaire
                  </Link>
                  <Link
                    href={`/content/modules/${module.id}/lessons/new?type=presentation`}
                    className={`${primaryButtonClass} inline-flex items-center gap-2`}
                  >
                    <PlusIcon /> Presentation
                  </Link>
                </div>
              ) : null}
              {module.lessons.length === 0 ? (
                <ChapterMakeTiles moduleId={module.id} />
              ) : (
                <ContentDirectory>
                <Table variant="secondary">
                  <Table.ScrollContainer>
                    <Table.Content aria-label="Chapters">
                      <Table.Header>
                        <Table.Column isRowHeader>Chapter</Table.Column>
                        <Table.Column>Type</Table.Column>
                        <Table.Column>Status</Table.Column>
                        <Table.Column>Actions</Table.Column>
                      </Table.Header>
                      <Table.Body>
                        {module.lessons.map((item) => (
                          <Table.Row key={item.id} id={item.id} data-chapter-id={item.id}>
                            <Table.Cell>
                              <div
                                data-chapter-id={item.id}
                                className={`flex items-center gap-2 ${
                                  draggingId === item.id ? 'opacity-40' : ''
                                }`}
                              >
                                <button
                                  type="button"
                                  aria-label={`Drag ${item.title}`}
                                  className={`grid size-8 shrink-0 cursor-grab place-items-center rounded-full text-muted touch-none hover:bg-default/60 ${
                                    draggingId === item.id ? 'cursor-grabbing' : ''
                                  }`}
                                  onPointerDown={(event) => {
                                    if (event.button !== 0) return;
                                    event.preventDefault();
                                    event.currentTarget.setPointerCapture(event.pointerId);
                                    const host =
                                      event.currentTarget.closest('[role="row"]') ??
                                      event.currentTarget.closest('tr') ??
                                      event.currentTarget;
                                    const rect = host.getBoundingClientRect();
                                    activeDrag.current = item.id;
                                    dropRef.current = { id: item.id, edge: 'before' };
                                    setDraggingId(item.id);
                                    setDragPoint({ x: event.clientX, y: event.clientY });
                                    setDrop({
                                      id: item.id,
                                      edge: 'before',
                                      left: rect.left,
                                      top: rect.top,
                                      width: rect.width,
                                    });
                                  }}
                                  onPointerMove={(event) => {
                                    if (activeDrag.current !== item.id) return;
                                    setDragPoint({ x: event.clientX, y: event.clientY });
                                    const hit = document.elementFromPoint(event.clientX, event.clientY);
                                    const marker = hit?.closest('[data-chapter-id]');
                                    const targetId = marker?.getAttribute('data-chapter-id');
                                    if (!targetId || !(marker instanceof HTMLElement)) return;
                                    const host =
                                      marker.closest('[role="row"]') ?? marker.closest('tr') ?? marker;
                                    const rect = host.getBoundingClientRect();
                                    const edge =
                                      event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
                                    dropRef.current = { id: targetId, edge };
                                    setDrop({
                                      id: targetId,
                                      edge,
                                      left: rect.left,
                                      top: edge === 'before' ? rect.top : rect.bottom,
                                      width: rect.width,
                                    });
                                  }}
                                  onPointerUp={() => {
                                    if (activeDrag.current !== item.id) return;
                                    void finishDrag();
                                  }}
                                  onPointerCancel={() => {
                                    if (activeDrag.current !== item.id) return;
                                    void finishDrag();
                                  }}
                                >
                                  <HugeiconsIcon icon={DragDropVerticalIcon} size={16} strokeWidth={1.75} />
                                </button>
                                <div className="flex flex-col">
                                  <span>
                                    {item.position}. {item.title}
                                  </span>
                                  {item.minutes > 0 ? (
                                    <span className="text-xs text-muted">{item.minutes} min</span>
                                  ) : null}
                                </div>
                              </div>
                            </Table.Cell>
                            <Table.Cell>
                              {chapterTypeLabel(item)}
                            </Table.Cell>
                            <Table.Cell>
                              <div className="flex items-center gap-2">
                                <span className="w-44 min-w-0">
                                  <PublishStatus
                                    compact
                                    text={publishStatusText({
                                      state: publishState(item),
                                      publishAt: item.publishAt,
                                      hasDraft: Boolean(item.draft),
                                      draftPublishAt: item.draft?.publishAt ?? null,
                                    })}
                                  />
                                </span>
                                <Toggle
                                  label={item.isActive ? `Unpublish ${item.title}` : `Publish ${item.title}`}
                                  checked={item.isActive}
                                  onChange={() => void toggleLessonShown(item)}
                                />
                              </div>
                            </Table.Cell>
                            <Table.Cell>
                              <div className="flex flex-nowrap justify-end gap-1">
                                <Link
                                  href={`/content/modules/${module.id}/lessons/${item.id}`}
                                  className={smallButtonClass}
                                >
                                  Edit
                                </Link>
                                {canDelete ? (
                                  <button
                                    type="button"
                                    className={smallButtonClass}
                                    onClick={() => void deleteLesson(item)}
                                  >
                                    Delete
                                  </button>
                                ) : null}
                              </div>
                            </Table.Cell>
                          </Table.Row>
                        ))}
                      </Table.Body>
                    </Table.Content>
                  </Table.ScrollContainer>
                </Table>
                </ContentDirectory>
              )}
            </section>
            <aside className="flex flex-col gap-8">
              <ModulePreview
                compact
                title={title}
                description={description}
                slug={slug}
                visible={isActive}
                lessonCount={module.lessons.length}
              />
              <div className="flex items-center gap-4">
                <BadgeMedallion
                  title={title || 'Module'}
                  badge={module.badge}
                  className="size-14"
                  iconSize={24}
                  muted={!isActive}
                />
                <div className="flex min-w-0 flex-col gap-0.5">
                  <p className="text-sm font-medium">Achievement badge</p>
                  <p className="text-sm text-muted">Members earn this when every chapter is complete.</p>
                </div>
              </div>
              <div className="flex items-start justify-between gap-4 border-t border-border pt-6">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <p className="text-sm font-medium">Podcast support</p>
                  <p className="text-sm text-muted">
                    Members can play this module&apos;s chapters as audio on the Listen page.
                  </p>
                </div>
                <Toggle
                  label={module.podcastEnabled ? 'Turn off podcast support' : 'Turn on podcast support'}
                  checked={Boolean(module.podcastEnabled)}
                  onChange={(value) => void togglePodcast(value)}
                />
              </div>
            </aside>
            </div>
          ) : null}
        </div>
      )}

      <EditModuleModal
        isOpen={editing}
        module={module}
        onClose={() => setEditing(false)}
        onSaved={() => {
          void load();
        }}
      />
      <ConfirmModal
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => {
          void fetch('/api/admin/modules', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: moduleId }),
          }).then(async (res) => {
            setConfirmDelete(false);
            if (!res.ok) setToast({ message: 'Could not delete module', type: 'error' });
            else router.push('/content?tab=modules');
          });
        }}
        title="Delete module"
        message="This removes the module and its chapters. Questionnaires stay in the questionnaire list."
        confirmLabel="Delete"
      />
      {toast ? <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} /> : null}
      {draggingId && drop && drop.id !== draggingId ? (
        <div
          className="pointer-events-none fixed z-40 h-0.5 rounded-full bg-primary shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-primary)_30%,transparent)]"
          style={{ left: drop.left, top: drop.top - 1, width: drop.width }}
        />
      ) : null}
      {draggedLesson && dragPoint ? (
        <div
          className="pointer-events-none fixed z-50 flex max-w-xs items-center gap-2 rounded-lg bg-foreground px-3 py-2 text-sm text-background shadow-lg"
          style={{ left: dragPoint.x + 14, top: dragPoint.y + 14 }}
        >
          <HugeiconsIcon icon={DragDropVerticalIcon} size={14} strokeWidth={1.75} />
          <span className="truncate">
            {draggedLesson.position}. {draggedLesson.title}
          </span>
        </div>
      ) : null}
    </BuilderShell>
  );
}
