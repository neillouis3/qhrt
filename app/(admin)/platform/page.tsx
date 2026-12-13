'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Button, Chip, Typography } from '@heroui/react';
import { AdminPage } from '@/components/admin/AdminShell';
import { AdminSettingsSkeleton } from '@/components/admin/AdminLoaders';
import { Toggle } from '@/components/admin/content/shared/Toggle';
import {
  fieldClass,
  formatAdminDate,
  SchemaMissing,
  sendJson,
  SettingRow,
} from '@/components/admin/platform/PlatformUi';
import { ADMIN_FEATURE_KEYS, DEFAULT_APP_SETTINGS, FEATURE_LABELS, type AppSettings } from '@/lib/appSettingsShared';

export default function PlatformSettingsPage() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [saved, setSaved] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    void fetch('/api/admin/settings-platform', { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not load settings.');
        setSettings(data.settings);
        setSaved(data.settings);
        setSchemaMissing(Boolean(data.schemaMissing));
        setUpdatedAt(data.updatedAt ?? null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load settings.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const dirty = JSON.stringify(settings) !== JSON.stringify(saved);

  const save = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const data = await sendJson<{ settings: AppSettings; updatedAt: string }>(
        '/api/admin/settings-platform',
        'PATCH',
        settings
      );
      setSettings(data.settings);
      setSaved(data.settings);
      setUpdatedAt(data.updatedAt);
      setNotice('Saved. Members see the change within 30 seconds.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <AdminPage>
        <AdminSettingsSkeleton />
      </AdminPage>
    );
  }

  const featuresOff = ADMIN_FEATURE_KEYS.filter((key) => !settings.features[key]).length;

  return (
    <AdminPage>
      <div className="flex flex-col gap-1">
        <Typography type="h4" weight="normal">
          Platform settings
        </Typography>
        <Typography type="body-sm" color="muted">
          Switches that change the member app right away. No deploy needed.
          {updatedAt ? ` Last changed ${formatAdminDate(updatedAt)}.` : ''}
        </Typography>
      </div>

      {schemaMissing ? <SchemaMissing file="supabase/038_app_settings.sql" /> : null}
      {error ? (
        <Typography type="body-sm" className="text-danger">
          {error}
        </Typography>
      ) : null}
      {notice ? (
        <Typography type="body-sm" color="muted">
          {notice}
        </Typography>
      ) : null}

      {settings.maintenance.enabled ? (
        <div className="rounded-2xl bg-danger/10 px-4 py-3 text-sm">
          <span className="font-medium">Maintenance mode is on.</span>{' '}
          <span className="text-muted">Members are sent to a “Back soon” page. Admins can still sign in.</span>
        </div>
      ) : null}

      <div className="flex flex-col divide-y divide-border border-t border-border">
        <SettingsSection
          title="Access"
          description="Who can get into the app."
          status={
            settings.maintenance.enabled
              ? { label: 'Maintenance on', tone: 'danger' }
              : settings.signupsEnabled
                ? { label: 'Open', tone: 'success' }
                : { label: 'Sign-ups paused', tone: 'warning' }
          }
        >
          <SettingRow
            label="Maintenance mode"
            description="Members see a “Back soon” page instead of the app. Sign-ups pause too."
          >
            <Toggle
              label="Maintenance mode"
              checked={settings.maintenance.enabled}
              onChange={(enabled) => setSettings((s) => ({ ...s, maintenance: { ...s.maintenance, enabled } }))}
            />
          </SettingRow>
          {settings.maintenance.enabled ? (
            <div className="pb-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs text-muted">Message on the “Back soon” page</span>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={settings.maintenance.message}
                  onChange={(event) =>
                    setSettings((s) => ({ ...s, maintenance: { ...s.maintenance, message: event.target.value } }))
                  }
                  placeholder="We are making a few improvements. Back within the hour."
                  className={`${fieldClass} resize-none`}
                />
              </label>
            </div>
          ) : null}
          <SettingRow label="New sign-ups" description="When off, the sign-up page explains that accounts are paused.">
            <Toggle
              label="New sign-ups"
              checked={settings.signupsEnabled}
              onChange={(signupsEnabled) => setSettings((s) => ({ ...s, signupsEnabled }))}
            />
          </SettingRow>
        </SettingsSection>

        <SettingsSection
          title="Member features"
          description="Turn a feature off to hide it from Home, the menu, and Help. Its pages send members back to Home."
          status={
            featuresOff === 0
              ? { label: 'All on', tone: 'success' }
              : { label: `${featuresOff} off`, tone: 'warning' }
          }
        >
          {ADMIN_FEATURE_KEYS.map((key) => (
            <SettingRow key={key} label={FEATURE_LABELS[key].label} description={FEATURE_LABELS[key].description}>
              <Toggle
                label={FEATURE_LABELS[key].label}
                checked={settings.features[key]}
                onChange={(value) => setSettings((s) => ({ ...s, features: { ...s.features, [key]: value } }))}
              />
            </SettingRow>
          ))}
        </SettingsSection>

        <SettingsSection
          title="Support"
          description="How members reach the team."
          status={settings.supportEnabled ? { label: 'On', tone: 'success' } : { label: 'Paused', tone: 'warning' }}
        >
          <SettingRow
            label="“Ask a person” in Help"
            description="When off, members can still see quick resets and crisis numbers, but cannot send messages."
          >
            <Toggle
              label="Ask a person"
              checked={settings.supportEnabled}
              onChange={(supportEnabled) => setSettings((s) => ({ ...s, supportEnabled }))}
            />
          </SettingRow>
        </SettingsSection>
      </div>

      <div
        data-open={dirty}
        className="help-panel sticky bottom-5 z-30 mx-auto flex w-full max-w-xl items-center gap-3 rounded-2xl border border-border bg-background py-2.5 pr-2.5 pl-4 shadow-[0_18px_40px_-20px_rgba(15,23,42,0.45)] [transform-origin:bottom_center]"
      >
        <span className="min-w-0 flex-1 truncate text-sm">You have unsaved changes</span>
        <Button size="sm" variant="ghost" onPress={() => setSettings(saved)} isDisabled={saving}>
          Discard
        </Button>
        <Button
          size="sm"
          variant="primary"
          isPending={saving}
          isDisabled={!dirty || saving || schemaMissing}
          onPress={() => void save()}
        >
          Save changes
        </Button>
      </div>
    </AdminPage>
  );
}

const STATUS_TONE = {
  success: 'success',
  warning: 'warning',
  danger: 'danger',
} as const;

function SettingsSection({
  title,
  description,
  status,
  children,
}: {
  title: string;
  description: string;
  status?: { label: string; tone: keyof typeof STATUS_TONE };
  children: ReactNode;
}) {
  return (
    <section className="grid gap-4 py-7 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] lg:gap-12">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <Typography type="body" className="font-medium">
            {title}
          </Typography>
          {status ? (
            <Chip size="sm" variant="soft" color={STATUS_TONE[status.tone]}>
              {status.label}
            </Chip>
          ) : null}
        </div>
        <Typography type="body-sm" color="muted">
          {description}
        </Typography>
      </div>
      <div className="flex flex-col divide-y divide-border rounded-2xl bg-default/25 px-4">{children}</div>
    </section>
  );
}
