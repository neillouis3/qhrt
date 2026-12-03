import { AdminPage } from '@/components/admin/AdminShell';
import { AdminAccountSkeleton } from '@/components/admin/AdminLoaders';

export default function Loading() {
  return (
    <AdminPage>
      <AdminAccountSkeleton />
    </AdminPage>
  );
}
