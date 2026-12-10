import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AssessmentGridSkeleton } from '@/components/layout/PageSkeleton';
import LessonsPage from '@/components/user/LessonsPage';

export const metadata: Metadata = {
  title: 'Modules',
};

export default function Page() {
  return (
    <Suspense fallback={<AssessmentGridSkeleton />}>
      <LessonsPage />
    </Suspense>
  );
}
