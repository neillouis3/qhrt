'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button, Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ComputerIcon, Copy01Icon, SmartPhone01Icon } from '@hugeicons/core-free-icons';
import { useLocale } from '@/context/LocaleContext';
import type { AuthDevice } from '@/lib/authDevices';

function DeviceIcon({ name }: { name: string }) {
  const phone = /iPhone|iPad|Android/i.test(name);
  return (
    <HugeiconsIcon
      icon={phone ? SmartPhone01Icon : ComputerIcon}
      size={18}
      strokeWidth={1.5}
      className="shrink-0 text-muted"
    />
  );
}

export default function SettingsDevices({ userId }: { userId: string }) {
  const { t } = useLocale();
  const [devices, setDevices] = useState<AuthDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await fetch('/api/settings/sessions', { cache: 'no-store' });
      const json = (await res.json().catch(() => ({}))) as { devices?: AuthDevice[]; error?: string };
      if (!res.ok) throw new Error(json.error ?? 'Could not load devices.');
      setDevices(json.devices ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load devices.');
      setDevices([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const run = async (action: 'others' | 'revoke', id?: string) => {
    setBusy(id ?? action);
    setError('');
    try {
      const res = await fetch('/api/settings/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, id }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? 'Could not update devices.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update devices.');
    } finally {
      setBusy(null);
    }
  };

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(userId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError('Could not copy that id.');
    }
  };

  const others = devices.some((item) => !item.current);

  return (
    <section className="grid gap-4 border-t border-border pt-8 xl:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] xl:gap-10">
      <div className="flex flex-col gap-1">
        <Typography type="body" className="font-medium">
          {t('settings.devices.title')}
        </Typography>
        <Typography type="body-sm" color="muted">
          Where this account is signed in right now.
        </Typography>
      </div>
      <div className="flex min-w-0 flex-col rounded-2xl bg-default/25 px-4">

      <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-10">
        <div className="min-w-0 flex-1">
          <Typography type="body-sm" className="font-medium">{t('settings.devices.logoutAll')}</Typography>
          <Typography type="body-sm" color="muted" className="mt-0.5">
            {t('settings.devices.logoutAllHint')}
          </Typography>
        </div>
        <div className="shrink-0 sm:flex sm:justify-end">
          <Button
            size="sm"
            variant="danger-soft"
            isPending={busy === 'others'}
            isDisabled={!others || busy != null}
            onPress={() => void run('others')}
          >
            {t('settings.devices.logoutAll')}
          </Button>
        </div>
      </div>

      <div className="hidden grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.8fr)_auto] gap-3 px-0 py-2 text-xs text-muted sm:grid">
        <span>{t('settings.devices.name')}</span>
        <span>{t('settings.devices.lastActive')}</span>
        <span>{t('settings.devices.location')}</span>
        <span />
      </div>

      {loading ? (
        <Typography type="body-sm" color="muted" className="py-4">
          {t('settings.devices.loading')}
        </Typography>
      ) : (
        <ul className="flex flex-col">
          {devices.map((device) => (
            <li
              key={device.id}
              className="grid grid-cols-1 gap-2 border-t border-border py-4 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.8fr)_auto] sm:items-center sm:gap-3"
            >
              <div className="flex min-w-0 items-center gap-3">
                <DeviceIcon name={device.name} />
                <div className="min-w-0">
                  <Typography type="body-sm">{device.name}</Typography>
                  {device.current ? (
                    <Typography type="body-xs" className="text-brand">
                      {t('settings.devices.thisDevice')}
                    </Typography>
                  ) : null}
                </div>
              </div>
              <Typography type="body-sm" color="muted">
                {device.lastActive || '—'}
              </Typography>
              <Typography type="body-sm" color="muted">
                {device.location || '—'}
              </Typography>
              <div className="sm:justify-self-end">
                {device.current ? null : (
                  <Button
                    size="sm"
                    variant="outline"
                    isPending={busy === device.id}
                    isDisabled={busy != null}
                    onPress={() => void run('revoke', device.id)}
                  >
                    {t('settings.help.logout')}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {error ? (
        <Typography type="body-sm" className="py-2 text-danger">
          {error}
        </Typography>
      ) : null}

      <div className="flex flex-col gap-3 border-t border-border py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-10">
        <div className="min-w-0 flex-1">
          <Typography type="body-sm" className="font-medium">{t('settings.devices.userId')}</Typography>
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <Typography type="body-xs" color="muted" className="truncate font-mono">
            {userId}
          </Typography>
          <Button
            size="sm"
            variant="ghost"
            isIconOnly
            aria-label={copied ? t('settings.devices.copied') : t('settings.devices.copy')}
            onPress={() => void copyId()}
          >
            <HugeiconsIcon icon={Copy01Icon} size={16} strokeWidth={1.5} />
          </Button>
        </div>
      </div>
      </div>
    </section>
  );
}
