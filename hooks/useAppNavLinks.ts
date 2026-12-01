'use client';

import { useMemo } from 'react';
import type { NavItem } from '@/components/nav/Navbar';
import { useLocale } from '@/context/LocaleContext';
import { pathEnabled, useAppSettings } from '@/hooks/useAppSettings';

export function useUserNavLinks(): NavItem[] {
  const { t } = useLocale();
  const settings = useAppSettings();
  return useMemo(() => {
    const daily = [
      { name: t('nav.practice'), path: '/practice' },
      { name: t('nav.diary'), path: '/journal' },
      { name: t('nav.listen'), path: '/listen' },
    ].filter((item) => pathEnabled(settings, item.path));
    return [
      { name: t('nav.home'), path: '/home' },
      { name: t('nav.profile'), path: '/profile' },
      { name: t('nav.assessments'), path: '/lessons' },
      ...(daily.length > 0 ? [{ name: t('nav.daily'), items: daily }] : []),
    ];
  }, [t, settings]);
}

export function usePublicNavLinks(): NavItem[] {
  const { t } = useLocale();
  return useMemo(
    () => [
      { name: t('nav.about'), path: '/about' },
      { name: t('nav.pricing'), path: '/pricing' },
      { name: t('nav.faq'), path: '/faq' },
      { name: t('nav.testimonials'), path: '/testimonials' },
      { name: t('nav.privacy'), path: '/privacy' },
      { name: t('nav.contact'), path: '/contact' },
    ],
    [t]
  );
}
