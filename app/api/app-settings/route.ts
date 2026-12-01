import { NextResponse } from 'next/server';
import { getAppSettings } from '@/lib/appSettings';

/** Public view of the platform switches the member app needs to render. */
export async function GET() {
  const settings = await getAppSettings();
  return NextResponse.json(
    {
      maintenance: settings.maintenance,
      signupsEnabled: settings.signupsEnabled,
      features: settings.features,
      supportEnabled: settings.supportEnabled,
    },
    { headers: { 'cache-control': 'no-store' } }
  );
}
