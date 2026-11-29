import type { Metadata } from 'next';
import PricingPlans from '@/components/billing/PricingPlans';
import PublicPage from '@/components/layout/PublicPage';

export const metadata: Metadata = {
  title: 'Pricing',
};

export default function PricingPage() {
  return (
    <PublicPage
      title="Explore plans"
      intro="Start free with Foundation. Add one module, or open all of them with one payment."
    >
      <PricingPlans />
    </PublicPage>
  );
}
