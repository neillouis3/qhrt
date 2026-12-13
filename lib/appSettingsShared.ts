export type FeatureKey = 'breathe' | 'wind_down' | 'diary' | 'reflection' | 'practice';

export type AppSettings = {
  maintenance: { enabled: boolean; message: string };
  signupsEnabled: boolean;
  features: Record<FeatureKey, boolean>;
  supportEnabled: boolean;
};

export const FEATURE_KEYS: FeatureKey[] = ['breathe', 'wind_down', 'diary', 'reflection', 'practice'];

/**
 * The journal (diary) is being retired. It is switched off for everyone and cannot be
 * turned back on from the admin settings. Flip this to false to bring it back while the
 * code is still in the repo.
 */
export const JOURNAL_RETIRED = true;

/** Features an admin can switch on or off. Retired features are hidden. */
export const ADMIN_FEATURE_KEYS: FeatureKey[] = FEATURE_KEYS.filter((key) => !(JOURNAL_RETIRED && key === 'diary'));

/** Pages and APIs that belong to the retired journal. Nothing under these paths is served. */
export const RETIRED_JOURNAL_PAGES = ['/diary', '/journal', '/analytics/journal'];
export const RETIRED_JOURNAL_APIS = ['/api/diary', '/api/admin/journal'];

function underPath(pathname: string, base: string) {
  return pathname === base || pathname.startsWith(`${base}/`);
}

export function isRetiredJournalPage(pathname: string) {
  return JOURNAL_RETIRED && RETIRED_JOURNAL_PAGES.some((base) => underPath(pathname, base));
}

export function isRetiredJournalApi(pathname: string) {
  return JOURNAL_RETIRED && RETIRED_JOURNAL_APIS.some((base) => underPath(pathname, base));
}

export const FEATURE_LABELS: Record<FeatureKey, { label: string; description: string }> = {
  breathe: { label: 'Breathe', description: 'The full-screen breathing exercise.' },
  wind_down: { label: 'Wind down', description: 'Grounding, muscle release, and settle practices.' },
  diary: { label: 'Diary and journal', description: 'Daily notes, mood, and the journal.' },
  reflection: { label: 'Guided reflection', description: 'Voice and text reflection sessions.' },
  practice: { label: 'Practice and pause', description: 'Short practices for busy days.' },
};

/** Member routes each feature owns. A switched-off feature sends these back to Home. */
export const FEATURE_ROUTES: Record<FeatureKey, string[]> = {
  breathe: ['/breathe'],
  wind_down: ['/wind-down'],
  diary: ['/diary', '/journal'],
  reflection: ['/reflection'],
  practice: ['/practice', '/pause'],
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  maintenance: { enabled: false, message: '' },
  signupsEnabled: true,
  features: { breathe: true, wind_down: true, diary: !JOURNAL_RETIRED, reflection: true, practice: true },
  supportEnabled: true,
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

export function settingsFromRows(rows: { key: string; value: unknown }[]): AppSettings {
  const byKey = new Map(rows.map((row) => [row.key, row.value]));
  const maintenance = asRecord(byKey.get('maintenance'));
  const features = asRecord(byKey.get('features'));
  return {
    maintenance: {
      enabled: maintenance.enabled === true,
      message: typeof maintenance.message === 'string' ? maintenance.message : '',
    },
    signupsEnabled: byKey.get('signups_enabled') !== false,
    features: Object.fromEntries(
      FEATURE_KEYS.map((key) => [key, JOURNAL_RETIRED && key === 'diary' ? false : features[key] !== false])
    ) as Record<
      FeatureKey,
      boolean
    >,
    supportEnabled: byKey.get('support_enabled') !== false,
  };
}

export function disabledFeatureForPath(settings: AppSettings, pathname: string): FeatureKey | null {
  for (const key of FEATURE_KEYS) {
    if (settings.features[key]) continue;
    if (FEATURE_ROUTES[key].some((route) => pathname === route || pathname.startsWith(`${route}/`))) return key;
  }
  return null;
}
