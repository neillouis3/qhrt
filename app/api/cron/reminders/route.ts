import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { apiError } from '@/lib/apiError';
import { sendQuietReminders } from '@/lib/email/reminders';

export const maxDuration = 300;

function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return process.env.NODE_ENV !== 'production';
  return request.headers.get('authorization') === `Bearer ${secret}`;
}

/** Daily job (vercel.json). Vercel sends `Authorization: Bearer $CRON_SECRET`. */
export async function GET(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    return NextResponse.json(await sendQuietReminders());
  } catch (err) {
    return apiError(err, '[api/cron/reminders] GET');
  }
}
