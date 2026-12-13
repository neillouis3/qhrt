import type { Metadata } from 'next';
import Link from 'next/link';
import { Typography } from '@heroui/react';
import { buttonVariants } from '@heroui/styles';
import PublicPage from '@/components/layout/PublicPage';
import { getSiteContent } from '@/lib/siteContent';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSiteContent();
  return { title: content.text('rfm.seoTitle') };
}

function BulletList({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="flex flex-col gap-2">
      {items.map((item, index) => (
        <li key={`${index}-${item}`} className="flex gap-3">
          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
          <Typography type="body" color="muted">
            {item}
          </Typography>
        </li>
      ))}
    </ul>
  );
}

export default async function RightForMePage() {
  const content = await getSiteContent();
  const scope = [content.text('program.p4'), content.text('rfm.supports.note')].filter(Boolean).join(' ');

  return (
    <PublicPage title={content.text('rfm.title')} intro={content.text('rfm.intro')}>
      <div className="flex max-w-xl flex-col gap-12 pb-16">
        <section className="flex flex-col gap-4">
          <Typography type="body">{content.text('program.p1')}</Typography>
          <Typography type="body" color="muted">
            {content.text('program.p3')}
          </Typography>
        </section>

        <section className="flex flex-col gap-4">
          <Typography type="h4" weight="normal">
            {content.text('rfm.through.heading')}
          </Typography>
          <BulletList items={content.strings('rfm.through.items')} />
        </section>

        <section className="flex flex-col gap-4">
          <Typography type="h4" weight="normal">
            {content.text('rfm.expect.heading')}
          </Typography>
          <Typography type="body" color="muted">
            {content.text('rfm.expect.intro')}
          </Typography>
          <BulletList items={content.strings('rfm.expect.items')} />
          {content.text('rfm.expect.note') ? (
            <Typography type="body" color="muted">
              {content.text('rfm.expect.note')}
            </Typography>
          ) : null}
        </section>

        <section className="flex flex-col gap-4">
          <Typography type="h4" weight="normal">
            {content.text('rfm.supports.heading')}
          </Typography>
          <BulletList items={content.strings('rfm.supports.items')} />
          {scope ? (
            <Typography type="body" color="muted">
              {scope}
            </Typography>
          ) : null}
        </section>

        <section className="flex flex-col gap-4">
          <Typography type="h4" weight="normal">
            {content.text('ready.title')}
          </Typography>
          <Typography type="body" color="muted">
            {content.text('ready.body')}
          </Typography>
          <div>
            <Link href="/signup" className={buttonVariants({ size: 'sm', variant: 'primary' })}>
              {content.text('ready.button')}
            </Link>
          </div>
        </section>
      </div>
    </PublicPage>
  );
}
