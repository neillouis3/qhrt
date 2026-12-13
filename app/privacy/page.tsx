import type { Metadata } from 'next';
import { Typography } from '@heroui/react';
import PublicPage from '@/components/layout/PublicPage';
import { getSiteContent, itemText } from '@/lib/siteContent';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSiteContent();
  return { title: content.text('privacy.seoTitle') };
}

export default async function PrivacyPage() {
  const content = await getSiteContent();
  const sections = content.items('privacy.sections');
  const updated = content.text('privacy.updated');

  return (
    <PublicPage title={content.text('privacy.title')} intro={content.text('privacy.intro')}>
      <section className="flex max-w-xl flex-col gap-10 pb-8">
        {sections.map((section, index) => (
          <div key={`${index}-${itemText(section, 'title')}`} className="flex flex-col gap-3">
            <Typography type="h4" weight="normal">
              {itemText(section, 'title')}
            </Typography>
            <Typography type="body" color="muted" className="whitespace-pre-line">
              {itemText(section, 'body')}
            </Typography>
          </div>
        ))}
        {updated ? (
          <Typography type="body-xs" color="muted">
            {updated}
          </Typography>
        ) : null}
      </section>
    </PublicPage>
  );
}
