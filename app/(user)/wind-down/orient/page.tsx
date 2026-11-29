import type { Metadata } from 'next';
import { PracticeFocusShell } from '@/components/user/PracticeFocusShell';
import OrientPractice from '@/components/user/OrientPractice';

export const metadata: Metadata = {
  title: 'Orient',
};

export default function Page() {
  return (
    <PracticeFocusShell backHref="/practice" backLabel="Practice" practiceId="orient">
      <OrientPractice />
    </PracticeFocusShell>
  );
}
