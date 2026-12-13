import type { Metadata } from 'next';
import PricingPlans from '@/components/billing/PricingPlans';
import PublicPage from '@/components/layout/PublicPage';
import { getSiteContent } from '@/lib/siteContent';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSiteContent();
  return { title: content.text('pricing.seoTitle') };
}

export default async function PricingPage() {
  const content = await getSiteContent();
  return (
    <PublicPage title={content.text('pricing.title')} intro={content.text('pricing.intro')}>
      <PricingPlans />
    </PublicPage>
  );
}
