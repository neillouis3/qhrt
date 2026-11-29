import Image from 'next/image';
import Link from 'next/link';
import { Typography } from '@heroui/react';
import { buttonVariants } from '@heroui/styles';
import {
  BookOpen02Icon,
  ChartIncreaseIcon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Globe02Icon,
  ShieldCheckIcon,
} from '@hugeicons/core-free-icons';
import { LandingIcon } from '@/components/marketing/LandingIcons';
import HowItWorks from '@/components/marketing/HowItWorks';
import FaqList from '@/components/marketing/FaqList';
import { LandingCta } from '@/components/marketing/MarketingCtas';
import { FlowerOfLifeAid } from '@/components/marketing/PublicAids';
import { PackageBoard } from '@/components/billing/PackageBoard';
import SiteFooter from '@/components/layout/SiteFooter';

const features = [
  {
    title: 'Start with what matters',
    description: 'Choose a focus that feels relevant now, including sleep and life transitions.',
    icon: BookOpen02Icon,
  },
  {
    title: 'A guided path',
    description: 'Each lesson brings together clear education, thoughtful prompts, and guided reflection.',
    icon: ChartIncreaseIcon,
  },
  {
    title: 'A private space',
    description: 'Your reflections, journal entries, and progress stay connected to your account.',
    icon: ShieldCheckIcon,
  },
  {
    title: 'Move at your pace',
    description: 'Pause, return, or revisit a lesson whenever it fits your life. There is no program clock.',
    icon: Clock01Icon,
  },
  {
    title: 'Made for everyday life',
    description: 'Learn and practice wherever you feel comfortable, without appointments or a commute.',
    icon: Globe02Icon,
  },
  {
    title: 'Clear, one-time access',
    description: 'Foundation is included. Add one lesson when you need it, or open the full program.',
    icon: CheckmarkCircle02Icon,
  },
];

export default function LandingPage() {
  return (
    <div className="flex flex-1 flex-col items-center bg-background">
      <div className="flex w-full max-w-3xl flex-col px-6 lg:w-[60%] lg:max-w-none">
        <section className="grid items-center gap-12 pt-28 pb-24 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16 lg:pt-36 lg:pb-32">
          <div className="flex flex-col gap-8">
            <div className="flex max-w-xl flex-col gap-5">
              <Typography type="h1" weight="normal">
                What Is QHRT?
              </Typography>
              <Typography type="body" className="text-pretty leading-7">
                QHRT is a self-paced, self-directed educational wellness program designed to help
                you learn more about yourself and explore new ways of approaching everyday life.
              </Typography>
              <div className="flex flex-col gap-2">
                <Typography type="body-sm" color="muted" className="text-pretty leading-6">
                  You decide what feels relevant, how quickly you move through the program, and what
                  you choose to explore.
                </Typography>
                <Typography type="body-sm" color="muted" className="text-pretty leading-6">
                  The overall goal is simple: greater personal awareness, informed choice, everyday
                  well-being, and improved quality of life.
                </Typography>
              </div>
            </div>

            <LandingCta />
          </div>

          <div className="flex min-h-64 w-full items-center justify-center lg:min-h-[380px]">
            <FlowerOfLifeAid className="h-56 w-56 lg:h-80 lg:w-80" />
          </div>
        </section>

        <HowItWorks />
      </div>

      <section className="w-full py-20 sm:py-24">
        <div className="mx-auto w-full max-w-6xl px-6">
          <PackageBoard
            audience="guest"
            heading="What's right for you"
            layout="tiers"
            moreHref="/pricing"
            moreLabel="Check other packages"
          />
        </div>
      </section>

      <div className="flex w-full max-w-3xl flex-col px-6 lg:w-[60%] lg:max-w-none">
        <section className="flex flex-col gap-10 py-24">
          <div className="flex max-w-2xl flex-col gap-3">
            <Typography type="h3" weight="normal">
              Why QHRT
            </Typography>
            <Typography type="body" color="muted" className="text-pretty leading-7">
              A calm, self-directed way to learn, reflect, and make choices that support everyday
              well-being.
            </Typography>
          </div>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <li
                key={feature.title}
                className="flex min-h-48 flex-col gap-5 rounded-lg bg-default/30 p-6"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent-lighter dark:bg-primary/15">
                  <LandingIcon icon={feature.icon} size={18} className="text-primary" />
                </div>
                <div className="flex min-w-0 flex-col gap-2">
                  <Typography type="h4" weight="normal" className="tracking-tight">
                    {feature.title}
                  </Typography>
                  <Typography type="body-sm" color="muted" className="leading-6">
                    {feature.description}
                  </Typography>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section id="faq" className="flex scroll-mt-[var(--app-navbar-height)] flex-col gap-10 py-24">
          <div className="flex flex-col gap-2">
            <Typography type="h4" weight="normal">
              Frequently asked questions
            </Typography>
            <Typography type="body-sm" color="muted">
              Common questions about QHRT. If yours is not here,{' '}
              <Link href="/faq" className="text-brand hover:opacity-80">
                ask a question
              </Link>
              .
            </Typography>
          </div>
          <FaqList />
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
                Ready to Explore QHRT?
              </Typography>
              <Typography type="body-sm" color="muted">
                Create an account to access the QHRT educational wellness modules and begin
                exploring at your own pace.
              </Typography>
              <div>
                <Link href="/signup" className={buttonVariants({ size: 'sm', variant: 'primary' })}>
                  Create My Account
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
