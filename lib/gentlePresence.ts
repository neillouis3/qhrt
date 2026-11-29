import { toDateKey } from '@/lib/dateKey';

export interface GentlePresence {
  daysThisWeek: number;
  /** Consecutive days they signed in or opened the app, ending today or yesterday. */
  streakDays: number;
  /** ISO date keys (YYYY-MM-DD) in the rolling 7-day window that had activity. */
  activeDays: string[];
}

function uniqueDateKeys(values: string[]): string[] {
  return [...new Set(values.filter((key) => /^\d{4}-\d{2}-\d{2}$/.test(key)))];
}

function datesFromTimestamps(values: Array<string | null | undefined>): string[] {
  const keys: string[] = [];
  for (const value of values) {
    if (!value) continue;
    const key = toDateKey(new Date(value));
    if (key) keys.push(key);
  }
  return keys;
}

function shiftDateKey(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T12:00:00`);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

/** Consecutive open days. Today counts. Yesterday still counts until they miss a day. */
export function consecutiveOpenStreak(days: string[], todayKey = toDateKey(new Date())): number {
  const set = new Set(days);
  let cursor = todayKey;
  if (!set.has(cursor)) {
    cursor = shiftDateKey(todayKey, -1);
    if (!set.has(cursor)) return 0;
  }
  let count = 0;
  while (set.has(cursor)) {
    count += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return count;
}

function weekWindow(todayKey: string): string[] {
  const keys: string[] = [];
  const today = new Date(`${todayKey}T12:00:00`);
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date(today);
    date.setDate(date.getDate() - offset);
    keys.push(toDateKey(date));
  }
  return keys;
}

export function buildGentlePresence({
  diaryEntryDates,
  activityTimestamps = [],
  extraDates = [],
  openDates = [],
  todayKey = toDateKey(new Date()),
}: {
  diaryEntryDates: string[];
  activityTimestamps?: Array<string | null | undefined>;
  extraDates?: string[];
  /** Days they signed in or opened the app. */
  openDates?: string[];
  todayKey?: string;
}): GentlePresence {
  const window = weekWindow(todayKey);
  const windowSet = new Set(window);

  const allDays = uniqueDateKeys([
    ...diaryEntryDates,
    ...datesFromTimestamps(activityTimestamps),
    ...extraDates,
  ]).filter((key) => windowSet.has(key));
  const opens = uniqueDateKeys(openDates.length > 0 ? openDates : extraDates);

  return {
    daysThisWeek: allDays.length,
    streakDays: consecutiveOpenStreak(opens, todayKey),
    activeDays: allDays.sort(),
  };
}

export function gentlePresenceMessage(daysThisWeek: number): string | null {
  if (daysThisWeek <= 0) return null;
  if (daysThisWeek === 1) return 'You showed up 1 day this week.';
  return `You showed up ${daysThisWeek} days this week.`;
}
