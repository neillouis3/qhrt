'use client';

import { Suspense, use } from 'react';
import { AdminEditorSkeleton } from '@/components/admin/AdminLoaders';
import { BuilderShell } from '@/components/admin/content/BuilderShell';
import { ThemeEditor } from '@/components/admin/content/reflection/ThemeEditor';

export default function ReflectionThemePage({
  params,
}: {
  params: Promise<{ themeId: string }>;
}) {
  const { themeId } = use(params);
  return (
    <Suspense
      fallback={
        <BuilderShell title="Theme">
          <AdminEditorSkeleton />
        </BuilderShell>
      }
    >
      <ThemeEditor themeId={themeId} />
    </Suspense>
  );
}
