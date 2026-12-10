'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { OfferModal } from '@/components/billing/OfferModal';
import AssessmentsPage from '@/components/user/AssessmentsPage';
import { useLiveOffer } from '@/hooks/useCatalogOffers';
import { getOffer } from '@/lib/billing/catalog';

export default function LessonsPage() {
  const params = useSearchParams();
  const router = useRouter();
  const offer = useLiveOffer(getOffer(params.get('offer') ?? ''));

  return (
    <>
      <AssessmentsPage />
      <OfferModal offer={offer} mode="member" onClose={() => router.replace('/lessons')} />
    </>
  );
}
