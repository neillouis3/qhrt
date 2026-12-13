import type { Metadata } from 'next';
import PublicPage from '@/components/layout/PublicPage';
import FaqPage from '@/components/marketing/FaqPage';
import { getSiteContent, itemText } from '@/lib/siteContent';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSiteContent();
  return { title: content.text('faq.seoTitle') };
}

export default async function FaqRoute() {
  const content = await getSiteContent();
  const items = content.items('faq.items').map((item) => ({
    question: itemText(item, 'question'),
    answer: itemText(item, 'answer'),
    linkLabel: itemText(item, 'linkLabel'),
    linkHref: itemText(item, 'linkHref'),
  }));

  return (
    <PublicPage title={content.text('faq.title')} intro={content.text('faq.intro')}>
      <FaqPage items={items} />
    </PublicPage>
  );
}
