import type { AssessmentDefinition, AssessmentOutcome, AssessmentQuestion } from '@/lib/assessments';

export type AssessmentDraft = Omit<AssessmentDefinition, 'id' | 'created_at' | 'updated_at'> & {
  id?: string;
};

export type WizardStep = 'details' | 'questions' | 'results';

export const WIZARD_STEPS: { key: WizardStep; label: string }[] = [
  { key: 'details', label: 'Details' },
  { key: 'questions', label: 'Questions' },
  { key: 'results', label: 'Results' },
];

export function wizardHref(assessmentId: string, step: WizardStep, moduleId?: string | null): string {
  const path = `/content/assessments/${assessmentId}/${step}`;
  const host = moduleId?.trim();
  return host ? `${path}?module=${encodeURIComponent(host)}` : path;
}

const MODULE_DRAFT_KEY = 'qhrt-assessment-module:new';

export function newQuestionnairePath(moduleId: string): string {
  return `/content/assessments/new/details?module=${encodeURIComponent(moduleId)}`;
}

export function readWizardModule(): string {
  if (typeof window === 'undefined') return '';
  const fromQuery = new URLSearchParams(window.location.search).get('module')?.trim() ?? '';
  if (fromQuery) {
    sessionStorage.setItem(MODULE_DRAFT_KEY, fromQuery);
    return fromQuery;
  }
  return sessionStorage.getItem(MODULE_DRAFT_KEY)?.trim() ?? '';
}

export function forgetWizardModule(): void {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem(MODULE_DRAFT_KEY);
}

export function emptyDraft(displayOrder: number): AssessmentDraft {
  return {
    slug: '',
    title: '',
    description: null,
    instructions: null,
    disclaimer:
      'Educational self-check only. This is not a diagnosis, does not create a provider relationship, and does not replace care from a professional licensed in your state.',
    cover_image: null,
    scoring_method: 'sum',
    kind: 'check_in',
    questions: [],
    outcomes: [],
    display_order: displayOrder,
    is_active: true,
  };
}

/** A question that was added and then left empty. It should not block saving the title. */
export function isBlankQuestion(question: AssessmentQuestion): boolean {
  if (question.text.trim()) return false;
  if (question.type === 'practice') return !question.practiceId;
  if (question.type !== 'choice') return true;
  return !question.options.some((option) => option.label.trim() || option.value.trim());
}

export function isBlankOutcome(outcome: AssessmentOutcome): boolean {
  return !outcome.label.trim() && !outcome.summary.trim() && outcome.workbookIds.length === 0;
}

export function emptyQuestion(key: string): AssessmentQuestion {
  return {
    key,
    text: '',
    type: 'choice',
    options: [],
    reverse: false,
    category: null,
    required: true,
    showIf: null,
    practiceId: null,
    heading: null,
    section: null,
    stopIf: null,
  };
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function uniqueKey(prefix: string, taken: string[]): string {
  let n = taken.length + 1;
  while (taken.includes(`${prefix}${n}`)) n += 1;
  return `${prefix}${n}`;
}

export function optionalText(value: string): string | null {
  return value.trim() ? value : null;
}

export function detailsReady(draft: AssessmentDraft): string | null {
  if (!draft.title.trim()) return 'Add a title before continuing.';
  if (!draft.slug.trim()) return 'Add a URL slug before continuing.';
  return null;
}

export function questionsReady(draft: AssessmentDraft): string | null {
  if (draft.questions.filter((question) => question.type !== 'practice').length === 0) {
    return 'Add at least one question before continuing.';
  }
  return null;
}
