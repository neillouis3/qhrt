'use client';

import { use, useCallback, useEffect, useState } from 'react';
import { Typography } from '@heroui/react';
import { AdminFactsSkeleton } from '@/components/admin/AdminLoaders';
import { AdminPage } from '@/components/admin/AdminShell';
import ErrorState from '@/components/layout/ErrorState';

type Profile = {
  intakeCompleted: boolean;
  intakeDate: string | null;
  concern: string | null;
  sleep: string | null;
  goals: string | null;
  stressBefore: number | null;
};

function formatDay(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-muted">{label}</span>
      <span className="text-sm whitespace-pre-line">{value}</span>
    </div>
  );
}

export default function UserIntakePage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = use(params);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    fetch(`/api/admin/users/${userId}`)
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || 'Could not load intake.');
        return json as { profile: Profile };
      })
      .then((payload) => setProfile(payload.profile))
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load intake.'))
      .finally(() => setLoading(false));
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <AdminPage>
        <AdminFactsSkeleton />
      </AdminPage>
    );
  }

  if (error || !profile) {
    return (
      <ErrorState
        title="Intake unavailable"
        description={error ?? 'Could not load intake.'}
        onRetry={load}
        homeHref={`/users/${userId}`}
        homeLabel="Account"
      />
    );
  }

  return (
    <AdminPage>
      <section className="flex flex-col gap-4">
        <Typography type="body">Intake</Typography>
        <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
          <Fact label="Status" value={profile.intakeCompleted ? 'Done' : 'Pending'} />
          <Fact label="Date" value={formatDay(profile.intakeDate)} />
          <Fact label="Stress" value={profile.stressBefore == null ? '—' : String(profile.stressBefore)} />
          <Fact label="Concern" value={profile.concern || '—'} />
          <Fact label="Sleep" value={profile.sleep || '—'} />
          <Fact label="Goals" value={profile.goals || '—'} />
        </div>
      </section>
    </AdminPage>
  );
}
