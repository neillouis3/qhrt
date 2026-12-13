'use client';

import Link from 'next/link';
import { Typography, buttonVariants } from '@heroui/react';
import { useLocale } from '@/context/LocaleContext';

type CrisisResourcesProps = {
  /** Tighter copy for Home; full list on Help. */
  variant?: 'compact' | 'full';
};

export default function CrisisResources({ variant = 'full' }: CrisisResourcesProps) {
  const { t } = useLocale();

  if (variant === 'compact') {
    return (
      <Typography type="body-xs" color="muted">
        {t('crisis.compactStart')}
        <Link href="tel:988" className="text-brand underline-offset-2 hover:underline">
          988
        </Link>
        {t('crisis.compactMiddle')}
        <Link href="tel:911" className="text-brand underline-offset-2 hover:underline">
          911
        </Link>
        {t('crisis.compactEnd')}
      </Typography>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-4 rounded-xl bg-default/30 px-4 py-3.5">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-sm font-medium">{t('crisis.line988')}</span>
            <span className="text-xs text-muted">
              Free, confidential, 24/7 in the US · Press 1 for veterans · Press 2 for Spanish
            </span>
          </div>
          <Link
            href="tel:988"
            className={`${buttonVariants({ size: 'sm', variant: 'primary' })} shrink-0`}
          >
            Call 988
          </Link>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-xl bg-default/30 px-4 py-3.5">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-sm font-medium">{t('crisis.emergency')}</span>
            <span className="text-xs text-muted">
              Immediate danger anywhere in the US
            </span>
          </div>
          <Link
            href="tel:911"
            className={`${buttonVariants({ size: 'sm', variant: 'outline' })} shrink-0`}
          >
            Call 911
          </Link>
        </div>
      </div>

      <Typography type="body-xs" color="muted" className="px-1">
        Living with Deliberate Intention is a self-paced educational program, not therapy or emergency care.
      </Typography>
    </div>
  );
}
