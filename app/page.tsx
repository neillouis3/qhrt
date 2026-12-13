import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Typography } from '@heroui/react';
import { buttonVariants } from '@heroui/styles';
import { LandingIcon } from '@/components/marketing/LandingIcons';
import HowItWorks from '@/components/marketing/HowItWorks';
import FaqList from '@/components/marketing/FaqList';
import { LandingCta } from '@/components/marketing/MarketingCtas';
import { FlowerOfLifeAid } from '@/components/marketing/PublicAids';
import { featureIcon } from '@/components/marketing/featureIcons';
import { PackageBoard } from '@/components/billing/PackageBoard';
import SiteFooter from '@/components/layout/SiteFooter';
import { getSiteContent, itemItems, itemText } from '@/lib/siteContent';

// Wording is edited in the admin, so this page is built on each request.
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSiteContent();
  return {
    title: { absolute: content.text('home.seoTitle') },
    description: content.text('home.seoDescription'),
  };
}

export default async function LandingPage() {
  const content = await getSiteContent();
  const intro = [content.text('program.p2'), content.text('program.p3'), content.text('program.p4')].filter(Boolean);
  const features = content.items('home.why.items');
  const faqItems = content.items('faq.items').map((item) => ({
    question: itemText(item, 'question'),
    answer: itemText(item, 'answer'),
    linkLabel: itemText(item, 'linkLabel'),
    linkHref: itemText(item, 'linkHref'),
  }));

  return (
    <div className="flex min-w-0 flex-1 flex-col items-center bg-background">
      <div className="flex w-full max-w-3xl flex-col px-6 lg:w-[60%] lg:max-w-none">
        <section className="grid items-center gap-12 pt-28 pb-24 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16 lg:pt-36 lg:pb-32">
          <div className="flex flex-col gap-8">
            <div className="flex max-w-xl flex-col gap-5">
              <div className="flex flex-col gap-2">
                <Typography type="h1" weight="normal">
                  {content.text('program.title')}
                </Typography>
                {content.text('program.subtitle') ? (
                  <Typography type="body" color="muted">
                    {content.text('program.subtitle')}
                  </Typography>
                ) : null}
              </div>
              <Typography type="body" className="text-pretty leading-7">
                {content.text('program.p1')}
              </Typography>
              <div className="flex flex-col gap-2">
                {intro.map((paragraph) => (
                  <Typography key={paragraph} type="body-sm" color="muted" className="text-pretty leading-6">
                    {paragraph}
                  </Typography>
                ))}
              </div>
            </div>

            <LandingCta primaryLabel={content.text('home.ctaPrimary')} secondaryLabel={content.text('home.ctaSecondary')} />
          </div>

          <div className="flex min-h-64 w-full items-center justify-center lg:min-h-[380px]">
            <FlowerOfLifeAid className="h-56 w-56 lg:h-80 lg:w-80" />
          </div>
        </section>

        <HowItWorks
          copy={{
            heading: content.text('home.how.heading'),
            intro: content.text('home.how.intro'),
            steps: content.items('home.how.steps').map((step) => ({
              verb: itemText(step, 'verb'),
              text: itemText(step, 'text'),
            })),
            reviewTitle: content.text('home.how.reviewTitle'),
            reviewText: content.text('home.how.reviewText'),
            modulesHeading: content.text('home.modules.heading'),
            modulesIntro: content.text('home.modules.intro'),
            modules: content.items('home.modules.list').map((module) => ({
              title: itemText(module, 'title'),
              chapters: itemItems(module, 'chapters').map((chapter) => ({
                title: itemText(chapter, 'title'),
                kicker: itemText(chapter, 'kicker'),
                summary: itemText(chapter, 'summary'),
              })),
            })),
          }}
        />
      </div>

      <section className="w-full py-20 sm:py-24">
        <div className="mx-auto w-full max-w-6xl px-6">
          <PackageBoard
            audience="guest"
            heading={content.text('home.pricing.heading')}
            layout="tiers"
            moreHref="/pricing"
            moreLabel={content.text('home.pricing.moreLabel')}
          />
        </div>
      </section>

      <div className="flex w-full max-w-3xl flex-col px-6 lg:w-[60%] lg:max-w-none">
        <section className="flex flex-col gap-10 py-24">
          <div className="flex max-w-2xl flex-col gap-3">
            <Typography type="h3" weight="normal">
              {content.text('home.why.heading')}
            </Typography>
            {content.text('home.why.intro') ? (
              <Typography type="body" color="muted" className="text-pretty leading-7">
                {content.text('home.why.intro')}
              </Typography>
            ) : null}
          </div>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature, index) => (
              <li
                key={`${index}-${itemText(feature, 'title')}`}
                className="flex min-h-48 flex-col gap-5 rounded-lg bg-default/30 p-6"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent-lighter dark:bg-primary/15">
                  <LandingIcon icon={featureIcon(itemText(feature, 'icon'))} size={18} className="text-primary" />
                </div>
                <div className="flex min-w-0 flex-col gap-2">
                  <Typography type="h4" weight="normal" className="tracking-tight">
                    {itemText(feature, 'title')}
                  </Typography>
                  <Typography type="body-sm" color="muted" className="leading-6">
                    {itemText(feature, 'description')}
                  </Typography>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section id="faq" className="flex scroll-mt-[var(--app-navbar-height)] flex-col gap-10 py-24">
          <div className="flex flex-col gap-2">
            <Typography type="h4" weight="normal">
              {content.text('home.faq.heading')}
            </Typography>
            <Typography type="body-sm" color="muted">
              {content.text('home.faq.intro')}{' '}
              <Link href="/faq" className="text-brand hover:opacity-80">
                {content.text('home.faq.linkLabel')}
              </Link>
              .
            </Typography>
          </div>
          <FaqList items={faqItems} />
        </section>

        <section className="py-24">
          <div className="relative min-h-72 overflow-hidden rounded-lg lg:min-h-80">
            <Image
              src="/auth-illustration.jpg"
              alt=""
              fill
              sizes="(min-width: 1024px) 60vw, 90vw"
              className="object-cover object-[20%_center]"
            />
            <div
              className="absolute inset-0 bg-gradient-to-r from-background via-background/85 to-background/20"
              aria-hidden
            />
            <div className="relative z-10 flex max-w-lg flex-col gap-4 p-8 sm:p-10 lg:p-12">
              <Typography type="h4" weight="normal">
                {content.text('ready.title')}
              </Typography>
              <Typography type="body-sm" color="muted">
                {content.text('ready.body')}
              </Typography>
              <div>
                <Link href="/signup" className={buttonVariants({ size: 'sm', variant: 'primary' })}>
                  {content.text('ready.button')}
                </Link>
              </div>
            </div>
          </div>
        </section>

        <SiteFooter />
      </div>
    </div>
  );
}
