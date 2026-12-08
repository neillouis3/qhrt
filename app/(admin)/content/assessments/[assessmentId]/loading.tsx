import { BuilderShell } from '@/components/admin/content/BuilderShell';
import { AdminEditorSkeleton } from '@/components/admin/AdminLoaders';

export default function Loading() {
  return (
    <BuilderShell title="Questionnaire">
      <AdminEditorSkeleton />
    </BuilderShell>
  );
}
