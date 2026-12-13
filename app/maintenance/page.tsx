import type { Metadata } from 'next';
import Link from 'next/link';
import { Typography } from '@heroui/react';
import Logo from '@/components/ui/Logo';
import { getAppSettings } from '@/lib/appSettings';

export const metadata: Metadata = {
  title: 'Back soon',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function MaintenancePage() {
  const settings = await getAppSettings();
  const active = settings.maintenance.enabled;
  const message =
    settings.maintenance.message.trim() ||
    'We are making a few improvements. Your work is saved, and everything will be here when we are back.';

  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-background px-6 py-16">
      <div className="flex w-full max-w-md flex-col gap-8">
        <div className="flex items-center gap-3">
          <Logo className="h-9 w-9" decorative />
          <Typography type="body" weight="medium">
            Living with Deliberate Intention
          </Typography>
        </div>
        <div className="flex flex-col gap-4">
          <Typography type="h1" weight="normal">
            {active ? 'Back soon' : 'We are back'}
          </Typography>
          <Typography type="body" color="muted">
            {active ? message : 'Maintenance is over. Pick up where you left off.'}
          </Typography>
          <Typography type="body-sm" color="muted">
            If you need urgent support, call or text 988. In immediate danger, call 911.
          </Typography>
        </div>
        <Link href={active ? '/' : '/home'} className="text-sm text-brand hover:opacity-80">
          {active ? 'Go to the Living with Deliberate Intention site' : 'Go to Home'}
        </Link>
      </div>
    </div>
  );
}
