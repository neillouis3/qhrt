'use client';

import { useEffect, useState } from 'react';
import { DEFAULT_APP_SETTINGS, disabledFeatureForPath, type AppSettings } from '@/lib/appSettingsShared';

let cached: AppSettings | null = null;
let inflight: Promise<AppSettings> | null = null;

function loadAppSettings(): Promise<AppSettings> {
  if (cached) return Promise.resolve(cached);
  inflight ??= fetch('/api/app-settings', { cache: 'no-store' })
    .then((res) => (res.ok ? res.json() : DEFAULT_APP_SETTINGS))
    .then((data: AppSettings) => {
      cached = { ...DEFAULT_APP_SETTINGS, ...data };
      return cached;
    })
    .catch(() => DEFAULT_APP_SETTINGS)
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export function useAppSettings(): AppSettings {
  const [settings, setSettings] = useState<AppSettings>(cached ?? DEFAULT_APP_SETTINGS);
  useEffect(() => {
    let cancelled = false;
    void loadAppSettings().then((value) => {
      if (!cancelled) setSettings(value);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return settings;
}

/** False when the path belongs to a feature an admin switched off. */
export function pathEnabled(settings: AppSettings, path: string): boolean {
  return disabledFeatureForPath(settings, path) === null;
}
