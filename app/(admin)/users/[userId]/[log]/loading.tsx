import { AdminPage } from '@/components/admin/AdminShell';
import { AdminTableSkeleton } from '@/components/admin/AdminLoaders';

export default function Loading() {
  return (
    <AdminPage>
      <AdminTableSkeleton toolbar={false} />
    </AdminPage>
  );
}
