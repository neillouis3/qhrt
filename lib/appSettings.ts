import { supabaseServer } from '@/lib/supabaseClient';
import { DEFAULT_APP_SETTINGS, settingsFromRows, type AppSettings } from '@/lib/appSettingsShared';

export * from '@/lib/appSettingsShared';

const CACHE_MS = 30_000;
let cached: { at: number; value: AppSettings } | null = null;

/** Platform switches, cached for 30 seconds. Missing table or errors fall back to defaults. */
export async function getAppSettings(): Promise<AppSettings> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;
  try {
    const { data, error } = await supabaseServer.from('app_settings').select('key, value');
    const value = error ? DEFAULT_APP_SETTINGS : settingsFromRows(data ?? []);
    cached = { at: Date.now(), value };
    return value;
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function clearAppSettingsCache() {
  cached = null;
}
