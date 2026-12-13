import type { Metadata } from 'next';
import { Card, Typography } from '@heroui/react';
import { surfaceClass } from '@/components/ui/AppCard';
import { PackageBoard } from '@/components/billing/PackageBoard';
import SiteFooter from '@/components/layout/SiteFooter';
import { getSiteContent, itemText } from '@/lib/siteContent';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSiteContent();
  return { title: content.text('about.seoTitle') };
}

export default async function AboutPage() {
  const content = await getSiteContent();
  const team = content.items('about.team.members');
  const missionParagraphs = [content.text('about.mission.p1'), content.text('about.mission.p2')].filter(Boolean);
  const quote = content.text('about.quote');
  const quoteAuthor = content.text('about.quoteAuthor');

  return (
    <div className="flex min-w-0 flex-1 flex-col items-center bg-background">
      <div className="flex w-full max-w-3xl flex-col gap-16 px-6 pt-12 lg:w-[60%] lg:max-w-none lg:pt-16">
        <section className="flex flex-col gap-8">
          <div className="flex max-w-xl flex-col gap-4">
            <Typography type="h3">
              {content.text('about.title')}
            </Typography>
            {[content.text('program.p1'), content.text('program.p2'), content.text('program.p4')]
              .filter(Boolean)
              .map((paragraph) => (
                <Typography key={paragraph} type="body" color="muted">
                  {paragraph}
                </Typography>
              ))}
          </div>
        </section>

        <section className="flex max-w-xl flex-col gap-8">
          {quote ? (
            <div className="flex flex-col gap-2">
              <Typography type="body">&ldquo;{quote}&rdquo;</Typography>
              {quoteAuthor ? (
                <Typography type="body-xs" color="muted">
                  {quoteAuthor}
                </Typography>
              ) : null}
            </div>
          ) : null}
          <div className="flex flex-col gap-4">
            <Typography type="h4" weight="normal">
              {content.text('about.mission.heading')}
            </Typography>
            {missionParagraphs.map((paragraph) => (
              <Typography key={paragraph} type="body" color="muted">
                {paragraph}
              </Typography>
            ))}
          </div>
        </section>

        <PackageBoard audience="guest" heading={content.text('about.access.heading')} />

        {team.length > 0 ? (
          <section className="flex flex-col gap-6">
            <Typography type="h4" weight="normal">
              {content.text('about.team.heading')}
            </Typography>
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {team.map((person, index) => (
                <li key={`${index}-${itemText(person, 'name')}`}>
                  <Card variant="transparent" className={`${surfaceClass} flex h-full flex-col gap-4 p-5 sm:p-6`}>
                    <div className="flex flex-col gap-1">
                      {itemText(person, 'role') ? (
                        <Typography type="body-xs" color="muted">
                          {itemText(person, 'role')}
                        </Typography>
                      ) : null}
                      <Card.Title className="font-normal tracking-tight">{itemText(person, 'name')}</Card.Title>
                    </div>
                    {itemText(person, 'bio') ? <Card.Description>{itemText(person, 'bio')}</Card.Description> : null}
                  </Card>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <SiteFooter />
      </div>
    </div>
  );
}
