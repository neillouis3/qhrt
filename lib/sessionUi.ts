import { toDateKey, parseDateKey } from '@/lib/dateKey';

export function formatTime(value: string): string {
  return new Date(value).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatStarted(value: string): string {
  const date = new Date(value);
  return `Started ${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} at ${formatTime(value)}`;
}

export function formatSectionDate(key: string): string {
  return parseDateKey(key).toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
  });
}

export function groupByDate<T>(items: T[], getValue: (item: T) => string): { key: string; items: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = toDateKey(getValue(item));
    if (!key) continue;
    const existing = groups.get(key);
    if (existing) existing.push(item);
    else groups.set(key, [item]);
  }

  return [...groups.entries()]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([key, grouped]) => ({
      key,
      items: [...grouped].sort((a, b) => getValue(b).localeCompare(getValue(a))),
    }));
}

export function statusLabel(status: string): string {
  if (status === 'completed') return 'Completed';
  if (status === 'active' || status === 'running') return 'In progress';
  if (status === 'paused') return 'Paused';
  if (status === 'initialized') return 'Ready';
  return status;
}

export function isGeoGatePath(pathname: string | null | undefined): boolean {
  return pathname === '/unavailable';
}

/** Full-screen check-in or breathing — no top navbar. */
export function isFocusSessionPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return (
    /^\/assessments\/[^/]+\/?$/.test(pathname) ||
    pathname === '/breathe' ||
    pathname.startsWith('/breathe/') ||
    pathname === '/pause' ||
    pathname.startsWith('/pause/') ||
    pathname.startsWith('/wind-down/') ||
    pathname === '/starting-out' ||
    pathname.startsWith('/starting-out/') ||
    /^\/modules\/[^/]+\/\d+\/?$/.test(pathname) ||
    /^\/modules\/[^/]+\/themes\/?$/.test(pathname) ||
    pathname === '/reflection' ||
    pathname.startsWith('/reflection/')
  );
}
