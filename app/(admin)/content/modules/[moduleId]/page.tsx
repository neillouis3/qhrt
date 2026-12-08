'use client';

import { use, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AdminPage } from '@/components/admin/AdminShell';
import { CreateModuleModal } from '@/components/admin/content/modules/CreateModuleModal';
import { ModuleEditor } from '@/components/admin/content/modules/ModuleEditor';
import { contentHref } from '@/components/admin/content/sidebarConfig';

export default function ModulePage({ params }: { params: Promise<{ moduleId: string }> }) {
  const { moduleId } = use(params);
  if (moduleId === 'new') return <NewModuleGate />;
  return <ModuleEditor moduleId={moduleId} />;
}

function NewModuleGate() {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const modulesHref = contentHref('assessment-engine', 'modules');
  return (
    <AdminPage>
      <CreateModuleModal
        isOpen={open}
        onClose={() => {
          setOpen(false);
          router.push(modulesHref);
        }}
        onFinish={(id) => {
          setOpen(false);
          router.replace(`/content/modules/${id}`);
        }}
      />
    </AdminPage>
  );
}
