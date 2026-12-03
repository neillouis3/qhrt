import { AdminPage } from '@/components/admin/AdminShell';
import { AdminFactsSkeleton } from '@/components/admin/AdminLoaders';

export default function Loading() {
  return (
    <AdminPage>
      <AdminFactsSkeleton count={6} />
    </AdminPage>
  );
}
