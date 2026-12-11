import type { Metadata } from 'next';
import ListenPage from '@/components/user/ListenPage';

export const metadata: Metadata = {
  title: 'Listen',
};

export default function Page() {
  return <ListenPage />;
}
