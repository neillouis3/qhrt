import { toDateKey } from '@/lib/dateKey';

export const PRACTICE_NEEDS = [
  { id: 'calm', title: 'Quiet a busy mind', description: 'Slow the breath and let the pace drop.' },
  { id: 'present', title: 'Come back to the room', description: 'Use your senses to land where you are.' },
  { id: 'body', title: 'Release the body', description: 'Let go of tension you are holding.' },
] as const;

export type PracticeNeed = (typeof PRACTICE_NEEDS)[number]['id'];

export const PRACTICE_CATALOG = [
  {
    id: 'pause',
    title: 'Pause',
    href: '/pause',
    cue: 'One quiet minute. Nothing to change.',
    art: 'pause',
    minutes: 1,
    need: 'calm',
    pinKind: 'wind-down',
  },
  {
    id: 'breathe',
    title: 'Breathe',
    href: '/breathe',
    cue: 'Inhale and exhale with a slow visual guide.',
    art: 'breathe',
    minutes: 2,
    need: 'calm',
    pinKind: 'breathe',
  },
  {
    id: 'settle',
    title: 'Settle',
    href: '/wind-down/settle',
    cue: 'A countdown that walks you into stillness.',
    art: 'settle',
    minutes: 1,
    need: 'calm',
    pinKind: 'wind-down',
  },
  {
    id: 'orient',
    title: 'Orient',
    href: '/wind-down/orient',
    cue: 'Name where you are, then feel what is holding you.',
    art: 'orient',
    minutes: 1,
    need: 'present',
    pinKind: 'wind-down',
  },
  {
    id: 'grounding',
    title: 'Grounding',
    href: '/wind-down/grounding',
    cue: 'Move through the five senses, one at a time.',
    art: 'grounding',
    minutes: 2,
    need: 'present',
    pinKind: 'wind-down',
  },
  {
    id: 'muscles',
    title: 'Muscles',
    href: '/wind-down/muscles',
    cue: 'Tense, then release. The count will lead.',
    art: 'muscles',
    minutes: 3,
    need: 'body',
    pinKind: 'wind-down',
  },
] as const;

export type PracticeId = (typeof PRACTICE_CATALOG)[number]['id'];
export type PracticeArt = (typeof PRACTICE_CATALOG)[number]['art'];
export type PracticeItem = (typeof PRACTICE_CATALOG)[number];

export const PRACTICE_DONE = 'done';
export const LAST_PRACTICE_KEY = 'qhrt-practice-last';
export const PRACTICE_DAYS_KEY = 'qhrt-practice-days';
const MAX_PRACTICE_DAYS = 60;

export function isPracticeId(value: string | null | undefined): value is PracticeId {
  return PRACTICE_CATALOG.some((practice) => practice.id === value);
}

export function practiceById(id: string | null | undefined) {
  return PRACTICE_CATALOG.find((practice) => practice.id === id) ?? null;
}

export function rememberPractice(id: PracticeId) {
  try {
    window.localStorage.setItem(LAST_PRACTICE_KEY, id);
    const today = toDateKey(new Date());
    const days = parsePracticeDays(window.localStorage.getItem(PRACTICE_DAYS_KEY));
    if (!days.includes(today)) {
      window.localStorage.setItem(
        PRACTICE_DAYS_KEY,
        [today, ...days].slice(0, MAX_PRACTICE_DAYS).join(',')
      );
    }
  } catch {
    // Private mode can block storage. The practice still opens.
  }
}

export function parsePracticeDays(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw.split(',').filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day));
}

export function readPracticeDaysRaw(): string {
  try {
    return window.localStorage.getItem(PRACTICE_DAYS_KEY) ?? '';
  } catch {
    return '';
  }
}

/** The last seven local days, oldest first. */
export function lastSevenDays(today = new Date()): string[] {
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (6 - index));
    return toDateKey(date);
  });
}

export function readLastPracticeId(): PracticeId | null {
  try {
    const value = window.localStorage.getItem(LAST_PRACTICE_KEY);
    return isPracticeId(value) ? value : null;
  } catch {
    return null;
  }
}

/** Prefer the time they set in onboarding. Otherwise use the clock. */
export function suggestedPracticeId(practiceTime: string | null | undefined, hour: number | null): PracticeId {
  if (practiceTime === 'morning') return 'breathe';
  if (practiceTime === 'afternoon') return 'orient';
  if (practiceTime === 'evening') return 'settle';
  if (hour == null || hour < 11) return 'breathe';
  if (hour < 17) return 'orient';
  if (hour < 22) return 'settle';
  return 'pause';
}
