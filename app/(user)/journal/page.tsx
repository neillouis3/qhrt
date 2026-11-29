import type { Metadata } from 'next';
import JournalPage from '@/components/user/JournalPage';

export const metadata: Metadata = {
  title: 'Journal',
};

export default function Page() {
  return <JournalPage />;
}
