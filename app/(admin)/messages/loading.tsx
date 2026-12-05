import { AdminPage } from '@/components/admin/AdminShell';
import { AdminTableSkeleton } from '@/components/admin/AdminLoaders';

export default function MessagesLoading() {
  return (
    <AdminPage>
      <AdminTableSkeleton rows={5} toolbar />
    </AdminPage>
  );
}
