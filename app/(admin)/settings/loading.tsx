import { AdminPage } from '@/components/admin/AdminShell';
import { AdminSettingsSkeleton } from '@/components/admin/AdminLoaders';

export default function Loading() {
  return (
    <AdminPage>
      <AdminSettingsSkeleton />
    </AdminPage>
  );
}
