import { AdminTableSkeleton } from '@/components/admin/AdminLoaders';
import { AdminPage } from '@/components/admin/AdminShell';

export default function Loading() {
  return (
    <AdminPage>
      <AdminTableSkeleton toolbar={false} />
    </AdminPage>
  );
}
