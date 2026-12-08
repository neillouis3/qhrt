'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { CreateModuleModal } from '@/components/admin/content/modules/CreateModuleModal';
import { PickModuleModal } from '@/components/admin/content/modules/PickModuleModal';
import { newQuestionnairePath } from '@/components/admin/content/assessments/wizard';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowRight01Icon,
  BookOpen01Icon,
  CheckListIcon,
  GridViewIcon,
  Menu01Icon,
  Presentation01Icon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';
import { AdminTableSkeleton } from '@/components/admin/AdminLoaders';
import { AdminNotice } from '@/components/admin/AdminNotice';
import { contentHref } from '@/components/admin/content/sidebarConfig';
import type { AssessmentDefinition } from '@/lib/assessments';
import type { LearningModule } from '@/lib/modules';
import { isReflectionLesson } from '@/lib/modules';

const DAY = 86_400_000;
const STALE_DAYS = 14;
const PREVIEW_LIMIT = 6;
const GENERAL_HREF = contentHref('assessment-engine', 'general');
const DRAFTS_HREF = `${GENERAL_HREF}&view=drafts`;
const RECENT_HREF = `${GENERAL_HREF}&view=recent`;
const MODULES_HREF = contentHref('assessment-engine', 'modules');
const PRESENTATIONS_HREF = contentHref('assessment-engine', 'presentations');
const QUESTIONNAIRES_HREF = contentHref('assessment-engine', 'assessment-builder');

type LoadState = 'loading' | 'ready' | 'error';
type LibraryLayout = 'list' | 'grid';

const LAYOUT_KEY = 'qhrt.admin.content.layout';
const layoutListeners = new Set<() => void>();

function subscribeLayout(listener: () => void) {
  layoutListeners.add(listener);
  return () => layoutListeners.delete(listener);
}

function readLayout(): LibraryLayout {
  try {
    return localStorage.getItem(LAYOUT_KEY) === 'grid' ? 'grid' : 'list';
  } catch {
    return 'list';
  }
}

function writeLayout(layout: LibraryLayout) {
  try {
    localStorage.setItem(LAYOUT_KEY, layout);
  } catch {
    // Private mode or quota; the choice just isn't kept.
  }
  layoutListeners.forEach((listener) => listener());
}

type RecentItem = {
  id: string;
  title: string;
  kind: 'module' | 'presentation' | 'questionnaire';
  editedAt: string | null;
  href: string;
};

function isStale(iso: string | null): boolean {
  if (!iso) return false;
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return false;
  return Date.now() - then >= STALE_DAYS * DAY;
}

function editedLabel(iso: string | null, stale: boolean): string {
  if (stale) return 'Still working on this?';
  if (!iso) return 'Edited recently';
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return 'Edited recently';
  const date = then.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  return `Edited ${date}`;
}

function byRecent(items: RecentItem[]): RecentItem[] {
  return [...items].sort((a, b) => {
    const aTime = a.editedAt ? Date.parse(a.editedAt) : 0;
    const bTime = b.editedAt ? Date.parse(b.editedAt) : 0;
    return (Number.isNaN(bTime) ? 0 : bTime) - (Number.isNaN(aTime) ? 0 : aTime);
  });
}

export function GeneralTab({
  showToast: _showToast,
}: {
  showToast: (message: string, type: 'success' | 'error') => void;
}) {
  void _showToast;
  const [courses, setCourses] = useState<LearningModule[]>([]);
  const [questionnaires, setQuestionnaires] = useState<AssessmentDefinition[]>([]);
  const [presentationStatus, setPresentationStatus] = useState<LoadState>('loading');
  const [questionnaireStatus, setQuestionnaireStatus] = useState<LoadState>('loading');
  const [pickingKind, setPickingKind] = useState<null | 'presentation' | 'questionnaire'>(null);
  const [creatingModule, setCreatingModule] = useState(false);
  const [createFor, setCreateFor] = useState<'module' | 'presentation' | 'questionnaire'>('module');
  const layout = useSyncExternalStore(subscribeLayout, readLayout, () => 'list' as LibraryLayout);
  const router = useRouter();
  const view = useSearchParams().get('view');
  const libraryView = view === 'drafts' || view === 'recent' ? view : null;

  const loadPresentations = useCallback(async () => {
    setPresentationStatus('loading');
    try {
      const response = await fetch('/api/admin/modules');
      const body = (await response.json()) as { modules?: LearningModule[] };
      if (!response.ok) throw new Error('modules');
      setCourses(body.modules ?? []);
      setPresentationStatus('ready');
    } catch {
      setPresentationStatus('error');
    }
  }, []);

  const loadQuestionnaires = useCallback(async () => {
    setQuestionnaireStatus('loading');
    try {
      const response = await fetch('/api/admin/assessments');
      const body = (await response.json()) as { assessments?: AssessmentDefinition[] };
      if (!response.ok) throw new Error('assessments');
      setQuestionnaires(body.assessments ?? []);
      setQuestionnaireStatus('ready');
    } catch {
      setQuestionnaireStatus('error');
    }
  }, []);

  useEffect(() => {
    void loadPresentations();
  }, [loadPresentations]);

  useEffect(() => {
    void loadQuestionnaires();
  }, [loadQuestionnaires]);

  const orderedCourses = useMemo(
    () => [...courses].sort((a, b) => a.displayOrder - b.displayOrder),
    [courses]
  );
  const needsCoursePick = presentationStatus === 'ready' && orderedCourses.length > 1;
  const onlyCourse = orderedCourses.length === 1 ? orderedCourses[0] : null;

  const presentationHref =
    presentationStatus === 'ready' && courses.length === 0
      ? null
      : onlyCourse
        ? `/content/modules/${onlyCourse.id}/lessons/new?type=presentation`
        : contentHref('assessment-engine', 'modules');
  const questionnaireHref =
    presentationStatus === 'ready' && courses.length === 0
      ? null
      : onlyCourse
        ? newQuestionnairePath(onlyCourse.id)
        : contentHref('assessment-engine', 'assessment-builder');

  const library = useMemo(() => {
    if (presentationStatus === 'loading' || questionnaireStatus === 'loading') return null;
    const drafts: RecentItem[] = [];
    const recent: RecentItem[] = [];
    const modules: RecentItem[] = [];
    const presentations: RecentItem[] = [];
    const questionnaireItems: RecentItem[] = [];
    const put = (item: RecentItem, shown: boolean) => {
      (shown ? recent : drafts).push(item);
      if (item.kind === 'module') modules.push(item);
      if (item.kind === 'presentation') presentations.push(item);
      if (item.kind === 'questionnaire') questionnaireItems.push(item);
    };
    if (presentationStatus === 'ready') {
      for (const course of courses) {
        put(
          {
            id: course.id,
            title: course.title,
            kind: 'module',
            editedAt: course.updatedAt,
            href: `/content/modules/${course.id}`,
          },
          course.isActive
        );
        for (const lesson of course.lessons) {
          if (lesson.kind !== 'presentation' || isReflectionLesson(lesson.steps)) continue;
          put(
            {
              id: lesson.id,
              title: lesson.title,
              kind: 'presentation',
              editedAt: lesson.updatedAt,
              href: `/content/modules/${course.id}/lessons/${lesson.id}`,
            },
            lesson.isActive
          );
        }
      }
    }
    if (questionnaireStatus === 'ready') {
      for (const item of questionnaires) {
        put(
          {
            id: item.id,
            title: item.title,
            kind: 'questionnaire',
            editedAt: item.updated_at ?? null,
            href: `/content/assessments/${item.id}`,
          },
          item.is_active
        );
      }
    }
    return {
      drafts: byRecent(drafts),
      recent: byRecent(recent),
      modules: byRecent(modules),
      presentations: byRecent(presentations),
      questionnaires: byRecent(questionnaireItems),
    };
  }, [courses, presentationStatus, questionnaireStatus, questionnaires]);

  if (libraryView) {
    const items = library ? (libraryView === 'drafts' ? library.drafts : library.recent) : null;
    const title = libraryView === 'drafts' ? 'All drafts' : 'All content';
    return (
      <div className="flex flex-col gap-6">
        <AdminNotice
          id="library-modules"
          title="Modules hold the rest of the library"
          detail="A presentation or a questionnaire is added inside a module."
          actionLabel="Open modules"
          href={MODULES_HREF}
        />
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm text-foreground">{title}</h2>
          <LayoutSwitch layout={layout} />
        </div>
        {items === null ? (
          <AdminTableSkeleton toolbar={false} rows={5} />
        ) : items.length === 0 ? (
          <p className="text-sm text-muted">{libraryView === 'drafts' ? 'No drafts.' : 'No content.'}</p>
        ) : (
          <ItemCollection items={items} stale={libraryView === 'drafts'} layout={layout} />
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <AdminNotice
        id="library-start"
        title="Start with a module"
        detail="Presentations and questionnaires are added after the module exists."
        actionLabel="Open modules"
        href={MODULES_HREF}
      />
      <section className="mt-6 rounded-xl bg-default/40 px-5 py-6 lg:px-7 lg:py-7">
        <h2 className="text-sm text-foreground">Start a new</h2>
        <div className="mt-4 flex gap-5 overflow-x-auto pb-1">
          <StartCard
            href={null}
            onOpen={() => {
              setCreateFor('module');
              setCreatingModule(true);
            }}
            title="Module"
            preview={<ModulePreview />}
            status={presentationStatus}
            onRetry={() => void loadPresentations()}
          />
          <StartCard
            href={needsCoursePick ? null : presentationHref}
            onOpen={
              needsCoursePick
                ? () => setPickingKind('presentation')
                : presentationHref
                  ? undefined
                  : () => {
                      setCreateFor('presentation');
                      setCreatingModule(true);
                    }
            }
            title="Presentation"
            preview={<SlidePreview />}
            status={presentationStatus}
            onRetry={() => void loadPresentations()}
            caption={
              presentationStatus === 'ready' && courses.length === 0 ? 'Name the module first' : null
            }
          />
          <StartCard
            href={needsCoursePick ? null : questionnaireHref}
            onOpen={
              needsCoursePick
                ? () => setPickingKind('questionnaire')
                : questionnaireHref
                  ? undefined
                  : () => {
                      setCreateFor('questionnaire');
                      setCreatingModule(true);
                    }
            }
            title="Questionnaire"
            preview={<QuestionPreview />}
            status={presentationStatus}
            onRetry={() => void loadPresentations()}
            caption={
              presentationStatus === 'ready' && courses.length === 0 ? 'Name the module first' : null
            }
          />
        </div>
      </section>

      {library ? (
        <div className="flex justify-end pt-5">
          <LayoutSwitch layout={layout} />
        </div>
      ) : null}

      {library && library.drafts.length > 0 ? (
        <ItemSection
          title="Drafts"
          href={DRAFTS_HREF}
          items={library.drafts.slice(0, PREVIEW_LIMIT)}
          stale
          layout={layout}
        />
      ) : null}
      {library && library.recent.length > 0 ? (
        <ItemSection
          title="Recent"
          href={RECENT_HREF}
          items={library.recent.slice(0, PREVIEW_LIMIT)}
          layout={layout}
        />
      ) : null}
      {library ? (
        <section className="flex flex-col gap-3 py-6">
          <CheckBanner
            href={MODULES_HREF}
            icon={BookOpen01Icon}
            title="Check modules"
            detail={countLine(library.modules.length, 'module', 'modules')}
          />
          <CheckBanner
            href={PRESENTATIONS_HREF}
            icon={Presentation01Icon}
            title="Check presentations"
            detail={countLine(library.presentations.length, 'presentation', 'presentations')}
          />
          <CheckBanner
            href={QUESTIONNAIRES_HREF}
            icon={CheckListIcon}
            title="Check questionnaires"
            detail={countLine(library.questionnaires.length, 'questionnaire', 'questionnaires')}
          />
        </section>
      ) : null}

      <PickModuleModal
        isOpen={pickingKind !== null}
        modules={orderedCourses}
        onClose={() => setPickingKind(null)}
        onPick={(id) => {
          const kind = pickingKind;
          setPickingKind(null);
          router.push(
            kind === 'questionnaire'
              ? newQuestionnairePath(id)
              : `/content/modules/${id}/lessons/new?type=presentation`
          );
        }}
        onNew={() => {
          const kind = pickingKind === 'questionnaire' ? 'questionnaire' : 'presentation';
          setPickingKind(null);
          setCreateFor(kind);
          setCreatingModule(true);
        }}
      />
      <CreateModuleModal
        isOpen={creatingModule}
        onClose={() => {
          setCreatingModule(false);
          setCreateFor('module');
        }}
        onFinish={(id) => {
          setCreatingModule(false);
          const next = createFor;
          setCreateFor('module');
          if (next === 'questionnaire') {
            router.push(newQuestionnairePath(id));
            return;
          }
          router.push(
            next === 'presentation' ? `/content/modules/${id}/lessons/new?type=presentation` : `/content/modules/${id}`
          );
        }}
      />
    </div>
  );
}

function countLine(count: number, one: string, many: string) {
  if (count === 0) return `None yet. Open the list when you want to add one.`;
  return `${count} ${count === 1 ? one : many}. Open the list to review or edit.`;
}

function CheckBanner({
  href,
  icon,
  title,
  detail,
}: {
  href: string;
  icon: IconSvgElement;
  title: string;
  detail: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-4 rounded-2xl bg-default/30 px-4 py-3.5 transition-colors hover:bg-default/50"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-background text-foreground">
        <HugeiconsIcon icon={icon} size={18} strokeWidth={1.5} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-medium">{title}</span>
        <span className="text-sm text-muted">{detail}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1 text-sm text-muted transition-colors group-hover:text-foreground">
        Open
        <HugeiconsIcon
          icon={ArrowRight01Icon}
          size={16}
          strokeWidth={1.5}
          className="transition-transform group-hover:translate-x-0.5"
        />
      </span>
    </Link>
  );
}

function LayoutSwitch({ layout }: { layout: LibraryLayout }) {
  return (
    <div role="group" aria-label="Library layout" className="flex rounded-full bg-default/40 p-0.5">
      {(
        [
          { id: 'list', label: 'List', icon: Menu01Icon },
          { id: 'grid', label: 'Cards', icon: GridViewIcon },
        ] as const
      ).map((option) => {
        const selected = layout === option.id;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={selected}
            aria-label={option.label}
            title={option.label}
            onClick={() => writeLayout(option.id)}
            className={`flex size-8 items-center justify-center rounded-full transition-colors ${
              selected ? 'bg-foreground text-background' : 'text-muted hover:text-foreground'
            }`}
          >
            <HugeiconsIcon icon={option.icon} size={16} strokeWidth={1.5} />
          </button>
        );
      })}
    </div>
  );
}

function ItemSection({
  title,
  href,
  items,
  stale = false,
  layout,
  limit,
}: {
  title: string;
  href: string;
  items: RecentItem[];
  stale?: boolean;
  layout: LibraryLayout;
  limit?: number;
}) {
  if (items.length === 0) return null;
  const shown = layout === 'grid' && limit ? items.slice(0, limit) : items;
  return (
    <section className="py-6">
      <Link href={href} className="inline-flex items-center gap-1 text-sm text-foreground hover:opacity-70">
        {title}
        <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={1.5} />
      </Link>
      <ItemCollection items={shown} stale={stale} layout={layout} />
    </section>
  );
}

function ItemCollection({
  items,
  stale = false,
  layout,
}: {
  items: RecentItem[];
  stale?: boolean;
  layout: LibraryLayout;
}) {
  if (layout === 'grid') {
    return (
      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4 lg:grid-cols-7">
        {items.map((item) => (
          <RecentCard key={`${item.kind}-${item.id}`} item={item} stale={stale} />
        ))}
      </div>
    );
  }
  return (
    <ul className="mt-3 flex flex-col">
      {items.map((item) => (
        <li key={`${item.kind}-${item.id}`}>
          <RecentLink item={item} stale={stale} />
        </li>
      ))}
    </ul>
  );
}

function StartCard({
  href,
  onOpen,
  title,
  preview,
  status,
  onRetry,
  caption,
}: {
  href: string | null;
  onOpen?: () => void;
  title: string;
  preview: ReactNode;
  status: LoadState;
  onRetry: () => void;
  caption?: string | null;
}) {
  const face = (
    <>
      <div className="transition-transform duration-150 group-hover:-translate-y-0.5">
        {status === 'loading' ? <PageSkeleton /> : preview}
      </div>
      <p className="mt-2 truncate text-left text-sm text-foreground">{title}</p>
    </>
  );
  return (
    <div className="w-32 shrink-0">
      {href ? (
        <Link href={href} className="group block">
          {face}
        </Link>
      ) : (
        <button type="button" onClick={onOpen} className="group block w-full">
          {face}
        </button>
      )}
      {status === 'error' ? (
        <p className="mt-0.5 text-xs text-muted">
          Couldn&apos;t load.{' '}
          <button type="button" className="underline" onClick={onRetry}>
            Retry
          </button>
        </p>
      ) : caption ? (
        <p className="mt-0.5 text-xs text-muted">{caption}</p>
      ) : null}
    </div>
  );
}

function previewFor(kind: RecentItem['kind']) {
  if (kind === 'presentation') return <SlidePreview />;
  if (kind === 'questionnaire') return <QuestionPreview />;
  return <ModulePreview />;
}

function RecentCard({ item, stale = false }: { item: RecentItem; stale?: boolean }) {
  const icon: IconSvgElement =
    item.kind === 'presentation' ? Presentation01Icon : item.kind === 'questionnaire' ? CheckListIcon : BookOpen01Icon;
  return (
    <Link href={item.href} className="group block min-w-0">
      <div className="transition-transform duration-150 group-hover:-translate-y-0.5">{previewFor(item.kind)}</div>
      <p className="mt-2 truncate text-left text-sm text-foreground">{item.title}</p>
      <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted">
        <HugeiconsIcon icon={icon} size={12} strokeWidth={1.5} className="shrink-0" />
        {editedLabel(item.editedAt, stale && isStale(item.editedAt))}
      </p>
    </Link>
  );
}

function RecentLink({ item, stale = false }: { item: RecentItem; stale?: boolean }) {
  const icon: IconSvgElement =
    item.kind === 'presentation' ? Presentation01Icon : item.kind === 'questionnaire' ? CheckListIcon : BookOpen01Icon;
  return (
    <Link
      href={item.href}
      className="flex items-center justify-between gap-4 rounded-xl px-3 py-2.5 text-sm transition-colors hover:bg-default/30"
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <HugeiconsIcon icon={icon} size={16} strokeWidth={1.5} className="shrink-0 text-muted" />
        <span className="truncate">{item.title}</span>
      </span>
      <span className="shrink-0 text-xs text-muted">{editedLabel(item.editedAt, stale && isStale(item.editedAt))}</span>
    </Link>
  );
}

function PageFrame({ children }: { children: ReactNode }) {
  return (
    <div className="aspect-[3/4] overflow-hidden rounded-md bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.16),0_0_0_1px_rgba(0,0,0,0.06)]">
      {children}
    </div>
  );
}

function PageSkeleton() {
  return <div className="aspect-[3/4] animate-pulse rounded-md bg-foreground/10" />;
}

function ModulePreview() {
  return (
    <PageFrame>
      <div className="flex h-full flex-col gap-2 pt-1" aria-hidden>
        <span className="h-2 w-2/3 rounded-full bg-neutral-900/15" />
        <span className="mt-2 h-1.5 w-full rounded-full bg-neutral-900/10" />
        <span className="h-1.5 w-full rounded-full bg-neutral-900/10" />
        <span className="h-1.5 w-4/5 rounded-full bg-neutral-900/10" />
        <span className="mt-3 h-1.5 w-full rounded-full bg-neutral-900/10" />
        <span className="h-1.5 w-3/5 rounded-full bg-neutral-900/10" />
      </div>
    </PageFrame>
  );
}

function SlidePreview() {
  return (
    <PageFrame>
      <div className="flex h-full flex-col gap-2" aria-hidden>
        <span className="h-8 rounded bg-neutral-900/10" />
        <span className="h-1.5 w-3/4 rounded-full bg-neutral-900/10" />
        <span className="h-1.5 w-full rounded-full bg-neutral-900/10" />
        <span className="mt-auto h-10 rounded bg-neutral-900/5" />
      </div>
    </PageFrame>
  );
}

function QuestionPreview() {
  return (
    <PageFrame>
      <div className="flex h-full flex-col gap-2.5 pt-1" aria-hidden>
        <span className="h-1.5 w-2/3 rounded-full bg-neutral-900/15" />
        <QuestionRow />
        <QuestionRow />
        <QuestionRow />
        <QuestionRow />
      </div>
    </PageFrame>
  );
}

function QuestionRow() {
  return (
    <span className="flex items-center gap-1.5">
      <span className="size-2 shrink-0 rounded-sm bg-neutral-900/15" />
      <span className="h-1.5 flex-1 rounded-full bg-neutral-900/10" />
    </span>
  );
}
