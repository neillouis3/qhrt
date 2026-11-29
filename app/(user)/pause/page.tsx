import type { Metadata } from 'next';
import { PracticeFocusShell } from '@/components/user/PracticeFocusShell';
import PausePractice from '@/components/user/PausePractice';

export const metadata: Metadata = {
  title: 'Pause',
};

export default function Page() {
  return (
    <PracticeFocusShell backHref="/practice" backLabel="Practice" practiceId="pause">
      <PausePractice />
    </PracticeFocusShell>
  );
}
