export const ADMIN_ACCOUNT_SECTIONS = [
  { id: 'account', label: 'Profile', href: '/settings/account' },
  { id: 'security', label: 'Security', href: '/settings/security' },
  { id: 'sessions', label: 'Sessions', href: '/settings/sessions' },
  { id: 'preferences', label: 'Preferences', href: '/settings/preferences' },
  { id: 'access', label: 'Access', href: '/settings/access' },
] as const;

export type AdminAccountSectionId = (typeof ADMIN_ACCOUNT_SECTIONS)[number]['id'];

export function isAdminAccountPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return ADMIN_ACCOUNT_SECTIONS.some(
    (section) => pathname === section.href || pathname.startsWith(`${section.href}/`)
  );
}

export function adminAccountSection(pathname: string | null | undefined): AdminAccountSectionId | null {
  if (!pathname) return null;
  return (
    ADMIN_ACCOUNT_SECTIONS.find(
      (section) => pathname === section.href || pathname.startsWith(`${section.href}/`)
    )?.id ?? null
  );
}
