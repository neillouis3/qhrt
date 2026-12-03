'use client';

import { use, useCallback, useEffect, useState } from 'react';
import { notFound } from 'next/navigation';
import { AdminTableSkeleton } from '@/components/admin/AdminLoaders';
import { AdminPage } from '@/components/admin/AdminShell';
import { USER_LOGS, userLogLabel, type UserLogSlug } from '@/components/admin/users/userLogPaths';
import { UserLogTable, type UserLogs } from '@/components/admin/users/userLogs';
import ErrorState from '@/components/layout/ErrorState';

export default function UserLogPage({ params }: { params: Promise<{ userId: string; log: string }> }) {
  const { userId, log } = use(params);
  const label = userLogLabel(log);
  const [logs, setLogs] = useState<UserLogs | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    fetch(`/api/admin/users/${userId}`)
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || 'Could not load that log.');
        return json as { logs: UserLogs };
      })
      .then((payload) => setLogs(payload.logs))
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load that log.'))
      .finally(() => setLoading(false));
  }, [userId]);

  useEffect(() => {
    if (label) load();
  }, [label, load]);

  if (!label || !USER_LOGS.some((item) => item.slug === log)) {
    notFound();
  }

  if (loading) {
    return (
      <AdminPage>
        <AdminTableSkeleton toolbar={false} />
      </AdminPage>
    );
  }

  if (error || !logs) {
    return (
      <ErrorState
        title="Log unavailable"
        description={error ?? 'Could not load that log.'}
        onRetry={load}
        homeHref={`/users/${userId}`}
        homeLabel="Account"
      />
    );
  }

  return (
    <AdminPage>
      <UserLogTable slug={log as UserLogSlug} logs={logs} />
    </AdminPage>
  );
}
