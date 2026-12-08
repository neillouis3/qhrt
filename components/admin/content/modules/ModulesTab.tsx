'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Dropdown, Typography, buttonVariants } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDown01Icon } from '@hugeicons/core-free-icons';
import ViewSwitch, { type ViewMode } from '@/components/ui/ViewSwitch';
import { AdminTableSkeleton } from '@/components/admin/AdminLoaders';
import { AdminNotice } from '@/components/admin/AdminNotice';
import { useAdminActor } from '@/components/admin/useAdminActor';
import ContentErrorBoundary from '@/components/admin/ContentErrorBoundary';
import { ConfirmModal } from '../shared/ConfirmModal';
import { SearchBox } from '../shared/SearchBox';
import { TableRowActions } from '../shared/TableRowActions';
import { Toggle } from '../shared/Toggle';
import { PlusIcon, primaryButtonClass } from '../assessments/fields';
import { CreateModuleModal } from './CreateModuleModal';
import AppCard from '@/components/ui/AppCard';
import CoverWash from '@/components/ui/CoverWash';
import { publishState, type LearningModule } from '@/lib/modules';
import { formatPublishTime } from '../shared/PublishBar';

const FILTERS = [
  { id: 'all', label: 'All modules' },
  { id: 'shown', label: 'Published' },
  { id: 'hidden', label: 'Draft' },
  { id: 'drafts', label: 'Has drafts' },
] as const;

const SORTS = [
  { id: 'order', label: 'Display order' },
  { id: 'title', label: 'A to Z' },
  { id: 'recent', label: 'Recently edited' },
  { id: 'chapters', label: 'Most chapters' },
] as const;

type Filter = (typeof FILTERS)[number]['id'];
type Sort = (typeof SORTS)[number]['id'];

const VIEW_KEY = 'qhrt.admin.modules.view';

function readView(): ViewMode {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'cards';
  } catch {
    return 'cards';
  }
}

function hasDraftLesson(module: LearningModule) {
  return module.lessons.some((lesson) => !lesson.isActive);
}

function matchesFilter(module: LearningModule, filter: Filter) {
  if (filter === 'shown') return module.isActive;
  if (filter === 'hidden') return !module.isActive;
  if (filter === 'drafts') return hasDraftLesson(module);
  return true;
}

export function ModulesTab({
  showToast,
}: {
  showToast: (msg: string, type: 'success' | 'error') => void;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [modules, setModules] = useState<LearningModule[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>(() => {
    const drafts = searchParams.get('drafts');
    if (drafts === 'course') return 'hidden';
    if (drafts === '1') return 'drafts';
    return 'all';
  });
  const [sort, setSort] = useState<Sort>('order');
  const [view, setView] = useState<ViewMode>('cards');
  const [confirmDelete, setConfirmDelete] = useState<LearningModule | null>(null);
  const [creating, setCreating] = useState(false);
  const actor = useAdminActor();
  const canDelete = actor?.tier !== 1;

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/modules');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load modules');
      setModules(json.modules ?? []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load modules', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setView(readView());
  }, []);

  const counts = useMemo(() => {
    const map = new Map<Filter, number>();
    for (const item of FILTERS) {
      map.set(item.id, modules.filter((module) => matchesFilter(module, item.id)).length);
    }
    return map;
  }, [modules]);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = modules.filter((item) => {
      if (!matchesFilter(item, filter)) return false;
      if (!term) return true;
      return (
        item.title.toLowerCase().includes(term) ||
        item.slug.toLowerCase().includes(term) ||
        (item.description ?? '').toLowerCase().includes(term)
      );
    });
    return [...list].sort((a, b) => {
      if (sort === 'title') return a.title.localeCompare(b.title);
      if (sort === 'recent') return (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '');
      if (sort === 'chapters') return b.lessons.length - a.lessons.length;
      return a.displayOrder - b.displayOrder;
    });
  }, [filter, modules, search, sort]);

  const sortLabel = SORTS.find((item) => item.id === sort)?.label ?? 'Display order';
  const filterLabel = FILTERS.find((item) => item.id === filter)?.label ?? 'All modules';

  return (
    <ContentErrorBoundary fallbackTitle="Modules failed to load">
      <div className="flex flex-col gap-6">
      <AdminNotice
        id="modules-shown"
          title="Published is what members can open"
        detail="Drafts stay in this list. Members only open a module after you publish it."
        actionLabel="Add module"
        onAction={() => setCreating(true)}
      />
      <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12">
        <aside className="flex flex-col gap-8 lg:sticky lg:top-6">
          <SearchBox placeholder="Search modules" onSearch={setSearch} />
          <button
            type="button"
            onClick={() => setCreating(true)}
            className={`${primaryButtonClass} flex w-full items-center justify-center gap-2`}
          >
            <PlusIcon />
            Add module
          </button>
          <section className="flex flex-col">
            {FILTERS.map((item) => {
              const selected = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setFilter(item.id)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-start text-sm transition-colors ${
                    selected ? 'bg-default/50 text-foreground' : 'text-muted hover:bg-default/30 hover:text-foreground'
                  }`}
                >
                  {item.label}
                  <span className="text-xs tabular-nums opacity-70">{counts.get(item.id) ?? 0}</span>
                </button>
              );
            })}
          </section>
          <section className="flex flex-col gap-2 px-3">
            <p className="text-sm font-medium">Sort by</p>
            <Dropdown>
              <Dropdown.Trigger
                className={`${buttonVariants({ size: 'sm', variant: 'outline' })} inline-flex w-full flex-row items-center justify-between gap-1 whitespace-nowrap data-[pressed=true]:transform-none! active:transform-none!`}
              >
                <span>{sortLabel}</span>
                <HugeiconsIcon icon={ArrowDown01Icon} size={14} strokeWidth={1.75} className="shrink-0" />
              </Dropdown.Trigger>
              <Dropdown.Popover placement="bottom start" className="min-w-44">
                <Dropdown.Menu aria-label="Sort modules" onAction={(key) => setSort(String(key) as Sort)}>
                  {SORTS.map((item) => (
                    <Dropdown.Item
                      key={item.id}
                      id={item.id}
                      textValue={item.label}
                      className={sort === item.id ? 'bg-default/50' : undefined}
                    >
                      <span className="text-sm">{item.label}</span>
                    </Dropdown.Item>
                  ))}
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown>
          </section>
        </aside>

        <section className="flex min-w-0 flex-col gap-5">
          <div className="flex items-center justify-between gap-4">
            <Typography type="h5" weight="normal">
              {filterLabel}
            </Typography>
            <ViewSwitch
              value={view}
              onChange={(next) => {
                setView(next);
                try {
                  localStorage.setItem(VIEW_KEY, next);
                } catch {
                  // Private mode or quota; the choice just isn't kept.
                }
              }}
            />
          </div>

        {loading ? (
          <AdminTableSkeleton toolbar={false} rows={6} />
        ) : rows.length === 0 ? (
          <p className="py-12 text-sm text-muted">
            {filter === 'hidden'
              ? 'No draft modules.'
              : filter === 'drafts'
                ? 'No modules with a draft chapter.'
                : filter === 'shown'
                  ? 'No shown modules.'
                  : search.trim()
                    ? `Nothing matches “${search.trim()}”.`
                    : 'No modules yet.'}
          </p>
        ) : (
          <div
            className={
              view === 'list'
                ? 'flex flex-col gap-2'
                : 'grid grid-cols-1 items-start gap-5 md:grid-cols-2 lg:grid-cols-3'
            }
          >
            {rows.map((module) => {
              const minutes = module.lessons.reduce((sum, lesson) => sum + (lesson.minutes || 0), 0);
              const chapters = module.lessons.length;
              const hidden = module.lessons.filter((lesson) => !lesson.isActive).length;
              const open = () => router.push(`/content/modules/${module.id}`);
              const detail =
                chapters === 0
                  ? 'No lessons yet'
                  : minutes > 0
                    ? `${chapters === 1 ? '1 lesson' : `${chapters} lessons`}, ${minutes} min`
                    : chapters === 1
                      ? '1 lesson'
                      : `${chapters} lessons`;
              const status =
                publishState(module) === 'scheduled'
                  ? `Scheduled ${formatPublishTime(module.publishAt)}`
                  : module.isActive
                    ? 'Published'
                    : 'Draft';
              const togglePublish = () => {
                void fetch('/api/admin/modules', {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ id: module.id, isActive: !module.isActive }),
                }).then((res) => {
                  if (!res.ok) showToast('Could not update that module.', 'error');
                  void load();
                });
              };
              const actions = (
                <TableRowActions
                  name={module.title}
                  onEdit={open}
                  onPreview={
                    module.lessons[0]
                      ? () =>
                          window.open(
                            `/modules/${module.slug}/${module.lessons[0]?.position ?? 1}?preview=1`,
                            '_blank',
                            'noopener'
                          )
                      : undefined
                  }
                  onDelete={canDelete ? () => setConfirmDelete(module) : undefined}
                />
              );
              if (view === 'list') {
                return (
                  <div
                    key={module.id}
                    className="flex items-center gap-4 rounded-2xl bg-default/30 px-4 py-3.5"
                  >
                    <button type="button" onClick={open} className="flex min-w-0 flex-1 flex-col gap-0.5 text-start">
                      <span className="truncate text-sm font-medium">{module.title}</span>
                      <span className="truncate text-xs text-muted">
                        {hidden > 0
                          ? `${detail}, ${hidden === 1 ? '1 draft lesson' : `${hidden} draft lessons`}`
                          : detail}
                        {` · ${status}`}
                      </span>
                    </button>
                    <div className="flex shrink-0 items-center gap-2">
                      <Toggle
                        label={module.isActive ? `Unpublish ${module.title}` : `Publish ${module.title}`}
                        checked={module.isActive}
                        onChange={togglePublish}
                      />
                      {actions}
                      <Link
                        href={`/content/modules/${module.id}`}
                        className={buttonVariants({ size: 'sm', variant: 'primary' })}
                      >
                        Open
                      </Link>
                    </div>
                  </div>
                );
              }
              return (
                <AppCard key={module.id} className="flex h-full flex-col overflow-hidden p-0">
                  <div className="relative">
                    <div className={module.isActive ? '' : 'opacity-50'}>
                      <CoverWash seed={module.slug} band />
                    </div>
                    <div className="absolute end-2 top-2 overflow-hidden rounded-full bg-white text-neutral-900 shadow-sm [&_button]:rounded-full [&_button]:text-neutral-900">
                      {actions}
                    </div>
                  </div>
                  <div className="flex flex-col px-5 pt-4 pb-4">
                    <Typography type="body" className="line-clamp-2 font-medium tracking-tight">
                      {module.title}
                    </Typography>
                    {module.description ? (
                      <Typography type="body-sm" color="muted" className="mt-1.5 line-clamp-2">
                        {module.description}
                      </Typography>
                    ) : null}
                    <div className="mt-4 flex items-center justify-between gap-3">
                      <p className="min-w-0 truncate text-xs text-muted">
                        {hidden > 0 ? `${detail}, ${hidden === 1 ? '1 draft lesson' : `${hidden} draft lessons`}` : detail}
                      </p>
                      <div className="flex shrink-0 items-center gap-3">
                        <span className="text-xs text-muted">{status}</span>
                        <Toggle
                          label={module.isActive ? `Unpublish ${module.title}` : `Publish ${module.title}`}
                          checked={module.isActive}
                          onChange={togglePublish}
                        />
                        <Link
                          href={`/content/modules/${module.id}`}
                          className={buttonVariants({ size: 'sm', variant: 'primary' })}
                        >
                          Open
                        </Link>
                      </div>
                    </div>
                  </div>
                </AppCard>
              );
            })}
          </div>
        )}
        </section>

        <CreateModuleModal
          isOpen={creating}
          onClose={() => {
            setCreating(false);
            void load();
          }}
          onFinish={(id) => {
            setCreating(false);
            router.push(`/content/modules/${id}`);
          }}
        />
        <ConfirmModal
          isOpen={confirmDelete != null}
          onClose={() => setConfirmDelete(null)}
          onConfirm={() => {
            if (!confirmDelete) return;
            void fetch('/api/admin/modules', {
              method: 'DELETE',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id: confirmDelete.id }),
            }).then(async (res) => {
              setConfirmDelete(null);
              if (!res.ok) showToast('Could not delete that module.', 'error');
              else {
                showToast('Module deleted', 'success');
                await load();
              }
            });
          }}
          title="Delete module"
          message="This removes the module and its lessons. Questionnaires stay in their own list."
          confirmLabel="Delete"
        />
      </div>
      </div>
    </ContentErrorBoundary>
  );
}
