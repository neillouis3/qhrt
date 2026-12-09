export type HomeNextKind = 'onboarding' | 'assessment' | 'practice';

export interface HomeNextProgress {
  done: number;
  total: number;
  moduleTitle: string;
  chapterPosition?: number;
}

export interface HomeNext {
  kind: HomeNextKind;
  title: string;
  description: string;
  reason?: string;
  progress?: HomeNextProgress;
  cta: string;
  href: string;
}

export interface HomeAssessmentActivity {
  id: string;
  slug: string;
  title: string;
  created_at: string;
}

export type HomeActivityKind = 'assessment';

export interface HomeActivityItem {
  id: string;
  kind: HomeActivityKind;
  title: string;
  detail: string;
  status: string;
  href: string;
}

export type TutorialStepId = 'starting-out' | 'onboarding' | 'assessment' | 'diary';
export type TutorialStepStatus = 'complete' | 'current' | 'upcoming';

export interface TutorialStep {
  id: TutorialStepId;
  title: string;
  description: string;
  href: string;
  status: TutorialStepStatus;
}

function activityAt(value: string | null | undefined, fallback: string): number {
  const ts = Date.parse(value || fallback);
  return Number.isNaN(ts) ? 0 : ts;
}

export function pickHomeNext({
  intakeCompleted,
  nextLesson,
  practiceTime,
}: {
  intakeCompleted: boolean;
  nextLesson?: HomeNext | null;
  practiceTime?: string | null;
}): HomeNext {
  if (!intakeCompleted) {
    return {
      kind: 'onboarding',
      title: 'Choose your focus',
      description: 'Tell us what you want to work on so we can suggest workbooks. You can skip any time.',
      cta: 'Continue',
      href: '/onboarding',
    };
  }

  if (nextLesson) return nextLesson;

  return idlePracticeNext(practiceTime);
}

export function nextLessonHomeNext(
  modules: Array<{
    slug?: string;
    title: string;
    description: string | null;
    displayOrder: number;
    access?: 'open' | 'locked';
    lessons: Array<{
      position: number;
      title: string;
      description: string | null;
      href: string;
      completedAt: string | null;
    }>;
  }>,
  options?: { presentingConcern?: string | null }
): HomeNext | null {
  const open = modules
    .filter((module) => module.access !== 'locked' && module.lessons.length > 0)
    .map((module) => ({
      module,
      done: module.lessons.filter((lesson) => lesson.completedAt).length,
      total: module.lessons.length,
    }))
    .filter((item) => item.done < item.total)
    .sort((a, b) => Number(b.done > 0) - Number(a.done > 0) || a.module.displayOrder - b.module.displayOrder);

  const concern = options?.presentingConcern?.trim().toLowerCase() ?? '';

  for (const item of open) {
    const lesson = item.module.lessons
      .slice()
      .sort((a, b) => a.position - b.position)
      .find((entry) => !entry.completedAt);
    if (!lesson) continue;
    const matchesConcern =
      concern.length > 0 &&
      (`${item.module.title} ${item.module.description ?? ''}`).toLowerCase().includes(concern);
    const reason =
      item.done > 0
        ? `Next chapter in ${item.module.title} — ${item.done} of ${item.total} done.`
        : matchesConcern
          ? `Matches your focus on ${options?.presentingConcern?.trim()}.`
          : item.module.slug === 'qhrt-foundation'
            ? 'Recommended starting module.'
            : `First chapter in ${item.module.title}.`;
    return {
      kind: 'practice',
      title: lesson.title,
      description: `${item.module.title} · Chapter ${lesson.position}`,
      reason,
      progress: {
        done: item.done,
        total: item.total,
        moduleTitle: item.module.title,
        chapterPosition: lesson.position,
      },
      cta: item.done > 0 ? 'Continue' : 'Start',
      href: lesson.href,
    };
  }

  return null;
}

export function idlePracticeNext(practiceTime?: string | null): HomeNext {
  if (practiceTime === 'morning') {
    return {
      kind: 'practice',
      title: 'A line for this morning',
      description: 'Write one note in your journal before the day gets loud.',
      reason: 'Matched to your morning practice preference.',
      cta: 'Journal',
      href: '/journal',
    };
  }
  if (practiceTime === 'afternoon') {
    return {
      kind: 'practice',
      title: 'Explore a focus area',
      description: 'Open the module library and pick the next one to start.',
      reason: 'Matched to your afternoon practice preference.',
      cta: 'Modules',
      href: '/lessons',
    };
  }
  return {
    kind: 'practice',
    title: 'A short practice',
    description: 'Pause, breathe, settle, or come back through your senses and muscles.',
    reason: 'A quick reset between modules.',
    cta: 'Practice',
    href: '/practice',
  };
}

export function buildHomeActivity({
  submissions,
  excludeHref,
  limit = 5,
}: {
  submissions: HomeAssessmentActivity[];
  excludeHref?: string | null;
  limit?: number;
}): HomeActivityItem[] {
  const rows: Array<HomeActivityItem & { at: number }> = [];

  for (const row of submissions) {
    const href = `/assessments/${row.slug}`;
    if (excludeHref && href === excludeHref) continue;
    rows.push({
      id: row.id,
      kind: 'assessment',
      title: row.title,
      detail: new Date(row.created_at).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      }),
      status: 'completed',
      href,
      at: activityAt(row.created_at, row.created_at),
    });
  }

  return rows
    .sort((a, b) => b.at - a.at)
    .slice(0, limit)
    .map(({ at: _at, ...item }) => item);
}

const TUTORIAL_STEPS: Array<{
  id: TutorialStepId;
  title: string;
  description: string;
  defaultHref: string;
}> = [
  {
    id: 'starting-out',
    title: 'Starting out with QHRT',
    description: 'What a session is like, and what to notice in your body.',
    defaultHref: '/modules/qhrt-foundation',
  },
  {
    id: 'onboarding',
    title: 'Onboarding',
    description: 'Help us get to know you.',
    defaultHref: '/onboarding',
  },
  {
    id: 'assessment',
    title: 'Take a self-check',
    description: 'Answer a few questions in a focus area to get matching workbooks.',
    defaultHref: '/assessments',
  },
  {
    id: 'diary',
    title: 'Write in your journal',
    description: 'A line about how today is going.',
    defaultHref: '/journal',
  },
];

export function buildHomeTutorial({
  intakeCompleted,
  assessmentsCompleted,
  diaryCount,
  startingOutCompleted = false,
}: {
  intakeCompleted: boolean;
  assessmentsCompleted: number;
  diaryCount: number;
  startingOutCompleted?: boolean;
}): TutorialStep[] {
  const done = {
    'starting-out': startingOutCompleted,
    onboarding: intakeCompleted,
    assessment: assessmentsCompleted > 0,
    diary: diaryCount > 0,
  };

  let currentAssigned = false;
  return TUTORIAL_STEPS.map((def) => {
    let status: TutorialStepStatus;
    if (done[def.id]) {
      status = 'complete';
    } else if (!currentAssigned) {
      status = 'current';
      currentAssigned = true;
    } else {
      status = 'upcoming';
    }
    return { id: def.id, title: def.title, description: def.description, href: def.defaultHref, status };
  });
}
