/**
 * Admin content hub — assessment engine (questions, scoring, workbook routing).
 */

'use client';

import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Toast } from '@/components/admin/content/shared/Toast';
import { resolveContentRoute } from '@/components/admin/content/sidebarConfig';
import type { TabKey } from '@/components/admin/content/types';
import { AssessmentsTab } from '@/components/admin/content/assessments/AssessmentsTab';
import { WorkbooksTab } from '@/components/admin/content/assessments/WorkbooksTab';
import { ModulesTab } from '@/components/admin/content/modules/ModulesTab';
import { PresentationsTab } from '@/components/admin/content/modules/PresentationsTab';
import { GeneralTab } from '@/components/admin/content/GeneralTab';
import { ReflectionThemesTab } from '@/components/admin/content/reflection/ReflectionThemesTab';
import { AdminPage } from '@/components/admin/AdminShell';
import { AdminTableSkeleton } from '@/components/admin/AdminLoaders';

function CatalogPanel({
  tab,
  showToast,
}: {
  tab: TabKey;
  showToast: (msg: string, type: 'success' | 'error') => void;
}) {
  if (tab === 'workbooks') return <WorkbooksTab showToast={showToast} />;
  if (tab === 'modules') return <ModulesTab showToast={showToast} />;
  if (tab === 'presentations') return <PresentationsTab showToast={showToast} />;
  if (tab === 'reflection-themes') return <ReflectionThemesTab showToast={showToast} />;
  if (tab === 'assessment-builder') return <AssessmentsTab showToast={showToast} />;
  return <GeneralTab showToast={showToast} />;
}

function ContentPageBody() {
  const searchParams = useSearchParams();
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const { tab: activeTab } = useMemo(() => resolveContentRoute(searchParams), [searchParams]);

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
  };

  return (
    <AdminPage>
      {activeTab ? <CatalogPanel tab={activeTab} showToast={showToast} /> : null}
      {toast ? (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      ) : null}
    </AdminPage>
  );
}

export default function AdminContentPage() {
  return (
    <Suspense
      fallback={
        <AdminPage>
          <AdminTableSkeleton />
        </AdminPage>
      }
    >
      <ContentPageBody />
    </Suspense>
  );
}
