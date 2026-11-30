'use client';

import { useEffect, useState } from 'react';

export type AdminActor = { id: string; tier: 0 | 1 };

export function useAdminActor() {
  const [actor, setActor] = useState<AdminActor | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch('/api/admin/me')
      .then((res) => res.json())
      .then((json) => {
        if (cancelled) return;
        if (json?.tier === 0 || json?.tier === 1) {
          setActor({ id: typeof json.id === 'string' ? json.id : '', tier: json.tier });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return actor;
}
