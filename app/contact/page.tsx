import type { Metadata } from 'next';
import Link from 'next/link';
import { Card, Typography, buttonVariants } from '@heroui/react';
import { surfaceClass } from '@/components/ui/AppCard';
import PublicPage from '@/components/layout/PublicPage';
import ContactSupportCard from '@/components/user/ContactSupportCard';
import { getSiteContent, itemText } from '@/lib/siteContent';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSiteContent();
  return { title: content.text('contact.seoTitle') };
}

export default async function ContactPage() {
  const content = await getSiteContent();
  const topics = content.items('contact.topics');
  const crisis = content.text('contact.crisis');

  return (
    <PublicPage title={content.text('contact.title')} intro={content.text('contact.intro')}>
      <section className="flex flex-col gap-10 pb-8">
        <ContactSupportCard />
        {topics.length > 0 ? (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {topics.map((topic, index) => (
              <li key={`${index}-${itemText(topic, 'title')}`}>
                <Card variant="transparent" className={`${surfaceClass} h-full`}>
                  <Card.Header>
                    <Card.Title className="font-normal tracking-tight">{itemText(topic, 'title')}</Card.Title>
                  </Card.Header>
                  <Card.Description>{itemText(topic, 'body')}</Card.Description>
                  {itemText(topic, 'href') && itemText(topic, 'label') ? (
                    <div className="pt-2">
                      <Link
                        href={itemText(topic, 'href')}
                        className={buttonVariants({ size: 'sm', variant: 'outline' })}
                      >
                        {itemText(topic, 'label')}
                      </Link>
                    </div>
                  ) : null}
                </Card>
              </li>
            ))}
          </ul>
        ) : null}
        {crisis ? (
          <Typography type="body" color="muted" className="max-w-xl">
            {crisis}
          </Typography>
        ) : null}
      </section>
    </PublicPage>
  );
}
