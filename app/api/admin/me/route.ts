import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { readAdmin } from '@/lib/adminAccess';

export async function GET(request: NextRequest) {
  const actor = await readAdmin(request);
  if (actor instanceof NextResponse) return actor;
  return NextResponse.json({ id: actor.id, tier: actor.tier });
}
