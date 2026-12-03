export type AnalyticsData = {
  totalUsers: number;
  totalSessions: number;
  intakeCompleted: number;
  activeUsers7d: number;
  activeUsers30d: number;
  signupsByDay: Array<{ date: string; count: number }>;
  sessionsByDay: Array<{ date: string; count: number }>;
  moodByDay: Array<{ date: string; avg_mood: number | null }> | null;
  ratingDistribution: {
    distribution: Record<number, number>;
    total: number;
    avgRating: number;
  } | null;
  stressReduction: {
    avgBefore: number;
    avgAfter: number;
    reductionPercent: number;
    userCount: number;
  } | null;
  app?: MemberAppAnalytics;
  practice?: {
    days7: PracticeWindow;
    days30: PracticeWindow;
    notesByDay: Array<{ date: string; count: number }>;
    lessonsByDay: Array<{ date: string; count: number }>;
    questionnairesByDay: Array<{ date: string; count: number }>;
    moodByDay: Array<{ date: string; avg: number | null }>;
  };
};

export type PracticeWindow = {
  notes: number;
  writers: number;
  words: number;
  lessons: number;
  questionnaires: number;
  reflections: number;
  avgMood: number | null;
  moodMix: Array<{ label: string; count: number }>;
};

export type MemberAreaKey =
  | 'checkins'
  | 'journal'
  | 'lessons'
  | 'modules'
  | 'certificates'
  | 'reflections'
  | 'questionnaires'
  | 'readiness';

export type MemberArea = {
  key: MemberAreaKey;
  count: number;
  people: number;
};

export type MemberModuleStat = {
  id: string;
  title: string;
  lessons: number;
  people: number;
  finishes: number;
  certificates: number;
};

export type MemberWindow = {
  active: number;
  signups: number;
  intake: number;
  areas: MemberArea[];
  modules: MemberModuleStat[];
  reflections: { started: number; finished: number; people: number };
  grants: number;
};

export type MemberAppAnalytics = {
  members: number;
  intake: number;
  accessNow: number;
  days7: MemberWindow;
  days30: MemberWindow;
  series: Record<'activity' | MemberAreaKey, Array<{ date: string; count: number }>>;
};

export function parseDay(date: string): Date {
  const parts = date.slice(0, 10).split('-');
  const year = Number(parts[0] ?? 0);
  const month = Number(parts[1] ?? 1);
  const day = Number(parts[2] ?? 1);
  return new Date(year, month - 1, day);
}

export function formatDay(date: string): string {
  return parseDay(date).toLocaleDateString('en', { month: 'short', day: 'numeric' });
}

export function formatDayLong(date: string): string {
  return parseDay(date).toLocaleDateString('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function deltaLabel(current: number, previous: number): { text: string; up: boolean | null } {
  if (previous <= 0 && current <= 0) return { text: 'No change', up: null };
  if (previous <= 0) return { text: 'New this period', up: true };
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return { text: 'Flat vs prior', up: null };
  return { text: `${pct > 0 ? '+' : ''}${pct}% vs prior`, up: pct > 0 };
}

export function sumWindow(rows: Array<{ count: number }>, start: number, end?: number) {
  return rows.slice(start, end).reduce((sum, row) => sum + row.count, 0);
}
