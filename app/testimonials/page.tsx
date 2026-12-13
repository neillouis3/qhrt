import type { Metadata } from 'next';
import PublicPage from '@/components/layout/PublicPage';
import TestimonialsPage from '@/components/marketing/TestimonialsPage';
import { getSiteContent } from '@/lib/siteContent';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSiteContent();
  return { title: content.text('testimonials.seoTitle') };
}

export default async function TestimonialsRoute() {
  const content = await getSiteContent();
  return (
    <PublicPage title={content.text('testimonials.title')} intro={content.text('testimonials.intro')}>
      <TestimonialsPage />
    </PublicPage>
  );
}
