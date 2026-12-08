import { supabaseServer } from '@/lib/supabaseClient';
import { missingColumn, missingRelation } from '@/lib/apiError';
import { loadAchievementBadgeRows } from '@/lib/moduleBadgeStore';
import { badgeForModule, type ModuleBadge } from '@/lib/moduleBadges';
import { blocksFromLegacy, parseSlideBlocks, type SlideBlock } from '@/lib/slides';

export type LessonKind = 'guide' | 'assessment' | 'presentation';

export const LESSON_KINDS: LessonKind[] = ['guide', 'assessment', 'presentation'];

export interface GuideStep {
  key: string;
  title: string;
  paragraphs: string[];
  points: string[];
  section: string | null;
  voiceover: string;
  /** Theme library for a Guided QHRT Reflection lesson, such as SLEEP. */
  domain: string | null;
  /** Slide canvas color. Used when the slide has placed blocks. */
  background?: string | null;
  /** Placed text, pictures, and shapes. Empty means the older title-and-points layout. */
  blocks?: SlideBlock[];
}

export interface ModuleLesson {
  id: string;
  moduleId: string;
  position: number;
  title: string;
  description: string | null;
  kind: LessonKind;
  assessmentId: string | null;
  assessmentSlug: string | null;
  steps: GuideStep[];
  minutes: number;
  isActive: boolean;
  /** Future time means scheduled. Null or past means live once active. */
  publishAt: string | null;
  /** Unpublished edits to a live chapter. Only admin loads include it. */
  draft: LessonDraftCopy | null;
  /** Last write on the lesson row. Null when the list did not select it. */
  updatedAt: string | null;
  href: string;
  completedAt: string | null;
}

export interface LessonDraftCopy {
  title: string;
  description: string | null;
  kind: LessonKind;
  steps: GuideStep[];
  savedAt: string | null;
  publishAt: string | null;
}

export type PublishState = 'draft' | 'scheduled' | 'live';

export function publishState(item: { isActive: boolean; publishAt: string | null }, now = Date.now()): PublishState {
  if (!item.isActive) return 'draft';
  if (item.publishAt && Date.parse(item.publishAt) > now) return 'scheduled';
  return 'live';
}

function liveForMembers(isActive: boolean, publishAt: string | null | undefined, now: number): boolean {
  return isActive && (!publishAt || Date.parse(publishAt) <= now);
}

export interface LearningModule {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  displayOrder: number;
  isActive: boolean;
  publishAt: string | null;
  updatedAt: string | null;
  lessons: ModuleLesson[];
  badge: ModuleBadge;
  access?: 'open' | 'locked';
  certificateKey?: string | null;
  /** Every time the member finished the module, newest first. */
  completions?: string[];
  /** Playable on /listen. Only admin loads include it. */
  podcastEnabled?: boolean;
}

interface LessonRow {
  id: string;
  module_id: string;
  position: number;
  title: string;
  description: string | null;
  kind: string;
  assessment_id: string | null;
  steps: unknown;
  is_active: boolean;
  updated_at?: string | null;
  publish_at?: string | null;
  draft?: unknown;
  draft_saved_at?: string | null;
  draft_publish_at?: string | null;
  assessments?:
    | { slug?: string; title?: string; questions?: unknown }
    | { slug?: string; title?: string; questions?: unknown }[]
    | null;
}

interface ModuleRow {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  display_order: number;
  is_active: boolean;
  updated_at?: string | null;
  publish_at?: string | null;
  module_lessons?: LessonRow[] | null;
}

export function parseLessonKind(value: unknown): LessonKind {
  return value === 'assessment' || value === 'presentation' ? value : 'guide';
}

export function lessonKindLabel(kind: LessonKind): string {
  if (kind === 'assessment') return 'Questionnaire';
  if (kind === 'presentation') return 'Presentation';
  return 'Practice';
}

export function isPlayableLesson(kind: LessonKind): boolean {
  return kind === 'guide' || kind === 'presentation';
}

/** Intro decks store spoken text on the step JSON. Works even when kind is still `guide`. */
export function looksLikePresentation(steps: GuideStep[]): boolean {
  return steps.some(
    (step) => Boolean(step.voiceover) || Boolean(step.section) || (step.blocks?.length ?? 0) > 0
  );
}

export function speechFromSlide(step: Pick<GuideStep, 'title' | 'paragraphs' | 'points' | 'voiceover' | 'blocks'>): string {
  if (step.voiceover.trim()) return step.voiceover.trim();
  const placed = (step.blocks ?? []).filter((block) => block.type === 'text').map((block) => block.text);
  if (placed.length > 0) {
    return placed.map((part) => part.trim()).filter(Boolean).join('. ');
  }
  return [step.title, ...step.paragraphs, ...step.points]
    .map((part) => part.trim())
    .filter(Boolean)
    .join('. ');
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function parseGuideSteps(raw: unknown): GuideStep[] {
  if (!Array.isArray(raw)) return [];
  const steps: GuideStep[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const title = typeof record.title === 'string' ? record.title.trim() : '';
    const paragraphs = Array.isArray(record.paragraphs)
      ? record.paragraphs.filter((line): line is string => typeof line === 'string' && line.trim() !== '').map((line) => line.trim())
      : [];
    const points = Array.isArray(record.points)
      ? record.points.filter((line): line is string => typeof line === 'string' && line.trim() !== '').map((line) => line.trim())
      : [];
    const domain = typeof record.domain === 'string' ? record.domain.trim() : '';
    const storedBlocks = parseSlideBlocks(record.blocks);
    const hasCopy = paragraphs.length > 0 || points.length > 0;
    const namedTitle = title.length > 0 && !/^Slide \d+$/.test(title);
    const blocks =
      storedBlocks.length > 0
        ? storedBlocks
        : hasCopy || namedTitle
          ? blocksFromLegacy(title, paragraphs, points)
          : [];
    const background = typeof record.background === 'string' && record.background.trim() ? record.background.trim() : null;
    const fallbackTitle =
      title || blocks.find((block) => block.type === 'text' && block.text.trim())?.text.trim() || '';
    if (!fallbackTitle && blocks.length === 0) continue;
    steps.push({
      key:
        typeof record.key === 'string' && record.key.trim()
          ? record.key.trim()
          : `slide_${steps.length + 1}`,
      title: fallbackTitle || `Slide ${steps.length + 1}`,
      paragraphs,
      points,
      section:
        typeof record.section === 'string' && record.section.trim() ? record.section.trim() : null,
      voiceover: typeof record.voiceover === 'string' ? record.voiceover.trim() : '',
      domain: domain || null,
      background,
      blocks,
    });
  }
  return steps;
}

/** Quiet estimate so a lesson can show how long it usually takes. */
export function estimateLessonMinutes(input: {
  kind: LessonKind;
  steps: GuideStep[];
  questionCount?: number;
}): number {
  if (input.kind === 'assessment') {
    const questions = input.questionCount ?? 0;
    return Math.max(4, Math.round(questions * 0.5) || 6);
  }
  if (input.kind === 'presentation') {
    const words = input.steps.reduce(
      (count, step) => count + speechFromSlide(step).split(/\s+/).filter(Boolean).length,
      0
    );
    return Math.max(4, Math.round(words / 130) || 5);
  }
  const steps = input.steps.length;
  if (steps === 0) return 5;
  return Math.max(3, steps);
}

export function minutesLabel(minutes: number): string {
  return minutes === 1 ? '1 min' : `${minutes} min`;
}

/** A Guided QHRT Reflection lesson is stored like any other lesson. Its screen keys mark it. */
export function isReflectionLesson(steps: GuideStep[]): boolean {
  return steps.some((step) => step.key.startsWith('reflection-'));
}

/** Chapter type as admins see it. Reflection chapters are stored as presentations but edited on their own. */
export function chapterTypeLabel(lesson: { kind: LessonKind; steps: GuideStep[] }): string {
  if (lesson.kind === 'assessment') return lessonKindLabel(lesson.kind);
  if (isReflectionLesson(lesson.steps)) return 'QHRT reflection';
  if (looksLikePresentation(lesson.steps)) return 'Presentation';
  return lessonKindLabel(lesson.kind);
}

export function reflectionDomainFromSteps(steps: GuideStep[]): string {
  const domain = steps.find((step) => step.domain)?.domain?.trim() ?? '';
  return /^[A-Z0-9_]+$/.test(domain) ? domain : 'SLEEP';
}

export function lessonHref(moduleSlug: string, lesson: { position: number; kind: LessonKind; assessmentSlug: string | null; steps?: GuideStep[] }): string {
  if (lesson.kind === 'assessment' && lesson.assessmentSlug) {
    return `/assessments/${lesson.assessmentSlug}`;
  }
  if (lesson.steps && isReflectionLesson(lesson.steps)) {
    return `/modules/${moduleSlug}/themes`;
  }
  return `/modules/${moduleSlug}/${lesson.position}`;
}

function draftFromRow(row: LessonRow): LessonDraftCopy | null {
  if (!row.draft || typeof row.draft !== 'object' || parseLessonKind(row.kind) === 'assessment') return null;
  const record = row.draft as Record<string, unknown>;
  const title = typeof record.title === 'string' ? record.title.trim() : '';
  const steps = parseGuideSteps(record.steps);
  if (!title || steps.length === 0) return null;
  const kind = parseLessonKind(record.kind);
  return {
    title,
    description: typeof record.description === 'string' && record.description.trim() ? record.description.trim() : null,
    kind: kind === 'assessment' ? 'guide' : kind,
    steps,
    savedAt: row.draft_saved_at ?? null,
    publishAt: row.draft_publish_at ?? null,
  };
}

/** Publishes a scheduled draft the first time anyone reads it after its time. */
function promoteDueDraft(row: LessonRow, draft: LessonDraftCopy): void {
  void supabaseServer
    .from('module_lessons')
    .update({
      title: draft.title,
      description: draft.description,
      kind: draft.kind,
      steps: draft.steps,
      draft: null,
      draft_saved_at: null,
      draft_publish_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', row.id)
    .eq('draft_publish_at', draft.publishAt)
    .then(({ error }) => {
      if (error) console.error('[modules] publish scheduled draft', error.message);
    });
}

type LoadView = 'member' | 'admin' | 'preview';

function lessonFromRow(moduleSlug: string, source: LessonRow, view: LoadView, now: number): ModuleLesson {
  const draft = draftFromRow(source);
  const due = Boolean(draft?.publishAt && Date.parse(draft.publishAt) <= now);
  if (draft && due && view === 'member') promoteDueDraft(source, draft);
  const overlay = draft && (view === 'preview' || due);
  const row: LessonRow = overlay
    ? { ...source, title: draft.title, description: draft.description, kind: draft.kind, steps: draft.steps }
    : source;

  const nested = row.assessments;
  const assessment = Array.isArray(nested) ? nested[0] : nested;
  const assessmentSlug = assessment?.slug || null;
  const steps = parseGuideSteps(row.steps);
  const kind =
    parseLessonKind(row.kind) === 'assessment'
      ? 'assessment'
      : looksLikePresentation(steps)
        ? 'presentation'
        : parseLessonKind(row.kind);
  const questionCount = Array.isArray(assessment?.questions) ? assessment.questions.length : 0;
  const lesson = {
    position: row.position,
    kind,
    assessmentSlug,
    steps,
  };
  return {
    id: row.id,
    moduleId: row.module_id,
    position: row.position,
    title: row.title,
    description: row.description,
    kind,
    assessmentId: row.assessment_id,
    assessmentSlug,
    steps,
    minutes: estimateLessonMinutes({ kind, steps, questionCount }),
    isActive: row.is_active,
    publishAt: row.publish_at ?? null,
    draft: view === 'member' || due ? null : draft,
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null,
    href: lessonHref(moduleSlug, lesson),
    completedAt: null,
  };
}

function moduleFromRow(row: ModuleRow, view: LoadView, now: number): LearningModule {
  const lessons = (row.module_lessons ?? [])
    .filter((lesson) => view !== 'member' || liveForMembers(lesson.is_active, lesson.publish_at, now))
    .map((lesson) => lessonFromRow(row.slug, lesson, view, now))
    .sort((a, b) => a.position - b.position);
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    displayOrder: row.display_order,
    isActive: row.is_active,
    publishAt: row.publish_at ?? null,
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null,
    lessons,
    badge: badgeForModule(row.slug, null),
  };
}

async function withAchievementBadges(modules: LearningModule[]): Promise<LearningModule[]> {
  try {
    const rows = await loadAchievementBadgeRows(modules.map((module) => module.id));
    if ('missing' in rows) return modules;
    return modules.map((module) => ({
      ...module,
      badge: badgeForModule(module.slug, rows.get(module.id)),
    }));
  } catch (err) {
    console.error('[modules] achievement badges', err);
    return modules;
  }
}

const MODULE_SELECT =
  'id, slug, title, description, display_order, is_active, updated_at, publish_at, module_lessons(id, module_id, position, title, description, kind, assessment_id, steps, is_active, updated_at, publish_at, draft, draft_saved_at, draft_publish_at, assessments(slug, title, questions))';

/** Before 045 there is no publish_at or draft. Everything active is live. */
const MODULE_SELECT_BEFORE_045 =
  'id, slug, title, description, display_order, is_active, updated_at, module_lessons(id, module_id, position, title, description, kind, assessment_id, steps, is_active, updated_at, assessments(slug, title, questions))';

type LoadOptions = {
  /** Admin view: hidden and scheduled content, with drafts kept separate. */
  includeInactive?: boolean;
  /** Admin preview: hidden content with drafts shown in place of the live copy. */
  preview?: boolean;
};

function loadView(options: LoadOptions): LoadView {
  if (options.preview) return 'preview';
  return options.includeInactive ? 'admin' : 'member';
}

async function selectModules(slug?: string) {
  const run = (columns: string) => {
    const query = supabaseServer.from('learning_modules').select(columns);
    return slug ? query.eq('slug', slug) : query.order('display_order', { ascending: true });
  };
  const first = await run(MODULE_SELECT);
  if (!first.error || !missingColumn(first.error)) return first;
  return run(MODULE_SELECT_BEFORE_045);
}

export async function loadModules(options: LoadOptions = {}): Promise<
  { modules: LearningModule[] } | { missing: true }
> {
  const { data, error } = await selectModules();

  if (error) {
    if (missingRelation(error)) return { missing: true };
    throw error;
  }

  const view = loadView(options);
  const now = Date.now();
  const modules = ((data ?? []) as unknown as ModuleRow[])
    .filter((row) => view !== 'member' || liveForMembers(row.is_active, row.publish_at, now))
    .map((row) => moduleFromRow(row, view, now));
  return { modules: await withAchievementBadges(modules) };
}

export async function loadModule(slug: string, options: LoadOptions = {}): Promise<
  { module: LearningModule | null } | { missing: true }
> {
  const { data, error } = await selectModules(slug);

  if (error) {
    if (missingRelation(error)) return { missing: true };
    throw error;
  }
  const row = ((data ?? []) as unknown as ModuleRow[])[0];
  if (!row) return { module: null };
  const view = loadView(options);
  const now = Date.now();
  if (view === 'member' && !liveForMembers(row.is_active, row.publish_at, now)) return { module: null };
  const [module] = await withAchievementBadges([moduleFromRow(row, view, now)]);
  return { module: module ?? null };
}

export async function withUserCompletions(
  modules: LearningModule[],
  userId: string
): Promise<LearningModule[]> {
  const lessons = modules.flatMap((module) => module.lessons);
  if (lessons.length === 0) return modules;

  const lessonIds = lessons.map((lesson) => lesson.id);
  const assessmentIds = lessons
    .map((lesson) => lesson.assessmentId)
    .filter((id): id is string => Boolean(id));

  const [guideRes, assessmentRes] = await Promise.all([
    supabaseServer
      .from('module_lesson_completions')
      .select('lesson_id, completed_at')
      .eq('user_id', userId)
      .in('lesson_id', lessonIds),
    assessmentIds.length > 0
      ? supabaseServer
          .from('assessment_submissions')
          .select('assessment_id, created_at')
          .eq('user_id', userId)
          .in('assessment_id', assessmentIds)
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [] as { assessment_id: string; created_at: string }[], error: null }),
  ]);

  const guideMap = new Map<string, string>();
  if (!guideRes.error && guideRes.data) {
    for (const row of guideRes.data) {
      if (typeof row.lesson_id === 'string' && typeof row.completed_at === 'string') {
        guideMap.set(row.lesson_id, row.completed_at);
      }
    }
  }

  const assessmentMap = new Map<string, string>();
  if (!assessmentRes.error && assessmentRes.data) {
    for (const row of assessmentRes.data) {
      if (typeof row.assessment_id === 'string' && typeof row.created_at === 'string' && !assessmentMap.has(row.assessment_id)) {
        assessmentMap.set(row.assessment_id, row.created_at);
      }
    }
  }

  return modules.map((module) => ({
    ...module,
    lessons: module.lessons.map((lesson) => ({
      ...lesson,
      completedAt:
        guideMap.get(lesson.id) ??
        (lesson.assessmentId ? assessmentMap.get(lesson.assessmentId) ?? null : null) ??
        null,
    })),
  }));
}

export async function completeGuideLesson(
  userId: string,
  lessonId: string
): Promise<{ completedAt: string } | { missing: true }> {
  const { data, error } = await supabaseServer
    .from('module_lesson_completions')
    .insert({ user_id: userId, lesson_id: lessonId })
    .select('completed_at')
    .single();

  if (!error && data?.completed_at) {
    return { completedAt: data.completed_at as string };
  }
  if (error && missingRelation(error)) return { missing: true };
  if (error && error.code === '23505') {
    const existing = await supabaseServer
      .from('module_lesson_completions')
      .select('completed_at')
      .eq('user_id', userId)
      .eq('lesson_id', lessonId)
      .maybeSingle();
    if (existing.data?.completed_at) return { completedAt: existing.data.completed_at as string };
  }
  if (error) throw error;
  throw new Error('Could not save completion.');
}
