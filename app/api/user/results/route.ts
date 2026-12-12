import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/adminAuth';
import { apiError, missingRelation } from '@/lib/apiError';
import { withWorkbooks, type AssessmentEvaluation, type AssessmentResult } from '@/lib/assessments';
import { supabaseServer } from '@/lib/supabaseClient';

export type ResultAttempt = {
  id: string;
  completedAt: string;
  score: number | null;
  outcome: string | null;
  topCategory: string | null;
};

export type MemberAssessmentResults = {
  assessmentId: string;
  slug: string;
  title: string;
  description: string | null;
  active: boolean;
  latest: AssessmentResult;
  previous: ResultAttempt | null;
  history: ResultAttempt[];
};

function attemptFrom(id: string, completedAt: string, result: AssessmentEvaluation): ResultAttempt {
  return {
    id,
    completedAt,
    score: typeof result.score === 'number' ? result.score : null,
    outcome: result.outcomes?.[0]?.label ?? null,
    topCategory: result.topCategory ?? null,
  };
}

export async function GET(request: NextRequest) {
  const userResult = await requireUser(request);
  if (userResult instanceof NextResponse) return userResult;
  if (!userResult) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { data, error } = await supabaseServer
      .from('assessment_submissions')
      .select('id, assessment_id, result, created_at, assessments ( id, slug, title, description, is_active )')
      .eq('user_id', userResult.user.id)
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) {
      if (missingRelation(error)) return NextResponse.json({ results: [] });
      return apiError(error, '[api/user/results] GET');
    }

    const groups = new Map<
      string,
      { meta: Record<string, unknown>; rows: { id: string; createdAt: string; result: AssessmentEvaluation }[] }
    >();
    for (const row of data ?? []) {
      const raw = row.assessments as unknown;
      const meta = (Array.isArray(raw) ? raw[0] : raw) as Record<string, unknown> | null;
      if (!meta) continue;
      const result = row.result as AssessmentEvaluation | null;
      if (!result || !Array.isArray(result.outcomes)) continue;
      const key = String(row.assessment_id);
      const group = groups.get(key) ?? { meta, rows: [] };
      group.rows.push({ id: String(row.id), createdAt: String(row.created_at), result });
      groups.set(key, group);
    }

    const results: MemberAssessmentResults[] = await Promise.all(
      [...groups.entries()].map(async ([assessmentId, { meta, rows }]) => {
        const [latestRow, previousRow] = rows;
        return {
          assessmentId,
          slug: String(meta.slug ?? ''),
          title: String(meta.title ?? 'Questionnaire'),
          description: typeof meta.description === 'string' ? meta.description : null,
          active: meta.is_active !== false,
          latest: await withWorkbooks(latestRow!.result, latestRow!.createdAt),
          previous: previousRow ? attemptFrom(previousRow.id, previousRow.createdAt, previousRow.result) : null,
          history: rows.map((item) => attemptFrom(item.id, item.createdAt, item.result)),
        };
      })
    );
    results.sort((a, b) => b.latest.completedAt.localeCompare(a.latest.completedAt));

    return NextResponse.json({ results }, { headers: { 'cache-control': 'private, no-store' } });
  } catch (err) {
    return apiError(err, '[api/user/results] GET');
  }
}
