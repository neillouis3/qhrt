export const USER_LOGS = [
  { slug: 'journal', label: 'Journal logs' },
  { slug: 'lessons', label: 'Lesson logs' },
  { slug: 'questionnaires', label: 'Questionnaire logs' },
  { slug: 'reflections', label: 'Reflection logs' },
  { slug: 'mood', label: 'Mood logs' },
  { slug: 'ratings', label: 'Rating logs' },
] as const;

export type UserLogSlug = (typeof USER_LOGS)[number]['slug'];

export function userLogLabel(slug: string): string | null {
  return USER_LOGS.find((item) => item.slug === slug)?.label ?? null;
}
