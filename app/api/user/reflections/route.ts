import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/adminAuth';
import { apiError, missingRelation } from '@/lib/apiError';
import { NEXT_STEPS, OBSERVATION_OUTCOMES, reflectionThemePath } from '@/lib/reflection';
import { supabaseServer } from '@/lib/supabaseClient';

export type MemberReflection = {
  id: string;
  status: 'ACTIVE' | 'COMPLETED';
  domain: string;
  domainLabel: string;
  theme: string;
  statement: string;
  /** First frustration rating, before breathing. */
  before: number | null;
  /** Last rating recorded. */
  after: number | null;
  ratings: number[];
  perspective: string;
  observation: string | null;
  observationNote: string;
  nextStep: string | null;
  createdAt: string;
  updatedAt: string;
  continueHref: string;
  againHref: string;
};

const DOMAIN_LABEL: Record<string, string> = {
  SLEEP: 'Sleep',
  LIFE_TRANSITIONS: 'Life Transitions',
};

export async function GET(request: NextRequest) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { data, error } = await supabaseServer
      .from('reflection_sessions')
      .select(
        'id, status, source_domain, theme_snapshot, clarifier_snapshot, custom_clarifier_text, ratings, perspective_text, observation_choice, observation_note, next_step, created_at, updated_at'
      )
      .eq('user_id', userResult.user.id)
      .order('updated_at', { ascending: false })
      .limit(100);
    if (error) {
      if (missingRelation(error)) return NextResponse.json({ reflections: [] });
      return apiError(error, '[api/user/reflections] GET');
    }

    const reflections: MemberReflection[] = (data ?? []).map((row) => {
      const ratings = Array.isArray(row.ratings) ? row.ratings.filter((n: unknown) => Number.isInteger(n)) : [];
      const domain = String(row.source_domain ?? 'SLEEP');
      const observation = OBSERVATION_OUTCOMES.find((item) => item.id === row.observation_choice);
      const next = NEXT_STEPS.find((item) => item.id === row.next_step);
      return {
        id: String(row.id),
        status: row.status === 'COMPLETED' ? 'COMPLETED' : 'ACTIVE',
        domain,
        domainLabel: DOMAIN_LABEL[domain] ?? 'Reflection',
        theme: String(row.theme_snapshot ?? ''),
        statement: String(row.custom_clarifier_text || row.clarifier_snapshot || ''),
        before: ratings.length > 0 ? ratings[0]! : null,
        after: ratings.length > 1 ? ratings[ratings.length - 1]! : null,
        ratings,
        perspective: String(row.perspective_text ?? ''),
        observation: observation?.title ?? null,
        observationNote: String(row.observation_note ?? ''),
        nextStep: next?.title ?? (row.next_step ? String(row.next_step) : null),
        createdAt: String(row.created_at),
        updatedAt: String(row.updated_at ?? row.created_at),
        continueHref: `/reflection?session=${row.id}`,
        againHref: reflectionThemePath(domain),
      };
    });

    return NextResponse.json({ reflections }, { headers: { 'cache-control': 'private, no-store' } });
  } catch (err) {
    return apiError(err, '[api/user/reflections] GET');
  }
}
