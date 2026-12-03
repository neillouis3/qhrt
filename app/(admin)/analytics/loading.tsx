import { AdminPage } from '@/components/admin/AdminShell';
import { DashboardBodySkeleton } from '@/components/layout/PageSkeleton';

export default function Loading() {
  return (
    <AdminPage>
      <DashboardBodySkeleton />
    </AdminPage>
  );
}
