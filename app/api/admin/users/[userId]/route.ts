import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { requireOwner } from '@/lib/adminAccess';
import { displayBillingReference, purchaseStatus } from '@/lib/billing/access';
import { BILLING_OFFERS, purchasableOffers } from '@/lib/billing/catalog';
import { listPaymentRows } from '@/lib/billing/payments';
import {
  ONBOARDING_EXPERIENCE,
  ONBOARDING_PRACTICE_TIMES,
  ONBOARDING_PRONOUNS,
  ONBOARDING_REFERRALS,
  ONBOARDING_REGULATION,
  ONBOARDING_RESOURCES,
  ONBOARDING_SLEEP,
  labelFor,
} from '@/lib/onboarding';
import { supabaseServer } from '@/lib/supabaseClient';
import { fullNameFromUser } from '@/lib/userName';

type Row = Record<string, unknown>;

function rowsOf(result: { data: unknown; error: { code?: string } | null }): Row[] {
  if (result.error) return [];
  return Array.isArray(result.data) ? (result.data as Row[]) : [];
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export async function GET(request: NextRequest, context: { params: Promise<{ userId: string }> }) {
  const actor = await requireOwner(request);
  if (actor instanceof NextResponse) return actor;

  const { userId } = await context.params;
  if (!userId) return NextResponse.json({ error: 'Choose a person.' }, { status: 400 });

  const { data: authData, error: authError } = await supabaseServer.auth.admin.getUserById(userId);
  if (authError || !authData.user) {
    return NextResponse.json({ error: 'That account was not found.' }, { status: 404 });
  }
  const account = authData.user;

  const [roleResult, progressResult, journalResult, lessonsResult, submissionsResult, reflectionsResult, moodsResult, ratingsResult] =
    await Promise.all([
      supabaseServer.from('user_roles').select('role, admin_tier').eq('user_id', userId).maybeSingle(),
      supabaseServer.from('user_progress').select('*').eq('user_id', userId).maybeSingle(),
      supabaseServer
        .from('diary_entries')
        .select('id, entry_date, title, body, mood, created_at')
        .eq('user_id', userId)
        .order('entry_date', { ascending: false })
        .limit(40),
      supabaseServer
        .from('module_lesson_completions')
        .select('id, completed_at, lesson_id')
        .eq('user_id', userId)
        .order('completed_at', { ascending: false })
        .limit(40),
      supabaseServer
        .from('assessment_submissions')
        .select('id, assessment_id, result, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(40),
      supabaseServer
        .from('reflection_sessions')
        .select('id, status, theme_snapshot, created_at, updated_at')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false })
        .limit(40),
      supabaseServer
        .from('mood_logs')
        .select('id, mood_score, logged_at')
        .eq('user_id', userId)
        .order('logged_at', { ascending: false })
        .limit(40),
      supabaseServer
        .from('session_ratings')
        .select('id, rating, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(40),
    ]);

  const lessonRows = rowsOf(lessonsResult);
  const lessonIds = lessonRows.map((row) => text(row.lesson_id)).filter(Boolean);
  const lessonTitles = new Map<string, string>();
  if (lessonIds.length > 0) {
    const { data } = await supabaseServer.from('module_lessons').select('id, title').in('id', lessonIds);
    for (const lesson of data ?? []) lessonTitles.set(lesson.id, lesson.title);
  }

  const submissionRows = rowsOf(submissionsResult);
  const assessmentIds = submissionRows.map((row) => text(row.assessment_id)).filter(Boolean);
  const assessmentTitles = new Map<string, string>();
  if (assessmentIds.length > 0) {
    const { data } = await supabaseServer.from('assessments').select('id, title').in('id', assessmentIds);
    for (const item of data ?? []) assessmentTitles.set(item.id, item.title);
  }

  let entitlementResult = await supabaseServer
    .from('billing_entitlements')
    .select('id, offer_key, source, granted_at, expires_at, stripe_checkout_session_id, helcim_transaction_id')
    .eq('user_id', userId);
  if (entitlementResult.error) {
    entitlementResult = (await supabaseServer
      .from('billing_entitlements')
      .select('id, offer_key, source, granted_at, expires_at, stripe_checkout_session_id')
      .eq('user_id', userId)) as typeof entitlementResult;
  }
  const entitlements = entitlementResult.error ? [] : rowsOf(entitlementResult);
  const meta = (account.user_metadata ?? {}) as Record<string, unknown>;
  const programGranted = meta.program_access === true || meta.program_access === 'grant';
  if (programGranted && !entitlements.some((row) => text(row.offer_key) === 'program')) {
    entitlements.push({
      id: '',
      offer_key: 'program',
      source: 'grant',
      granted_at: account.created_at,
      expires_at: null,
    });
  }
  const customerResult = await supabaseServer
    .from('billing_customers')
    .select('stripe_customer_id, helcim_customer_code')
    .eq('user_id', userId)
    .maybeSingle();
  const customer = (customerResult.error ? {} : customerResult.data ?? {}) as Row;

  const owned = new Map(
    entitlements.map((row) => [
      text(row.offer_key),
      {
        id: text(row.id),
        source: text(row.source),
        grantedAt: text(row.granted_at) || null,
        expiresAt: text(row.expires_at) || null,
        reference: displayBillingReference({
          id: text(row.id),
          helcimTransactionId: text(row.helcim_transaction_id),
          stripeCheckoutSessionId: text(row.stripe_checkout_session_id),
        }),
      },
    ])
  );

  const paymentRows = await listPaymentRows(userId);
  const invoices = [
    ...BILLING_OFFERS.filter((offer) => offer.kind !== 'included' && owned.has(offer.key)).map((offer) => {
    const entitlement = owned.get(offer.key);
    const granted = entitlement?.source === 'grant' || entitlement?.source === 'demo';
    return {
      key: offer.key,
      title: offer.title,
      kind: offer.kind === 'bundle' ? 'Bundle' : 'Lesson',
      reference: entitlement?.reference ?? null,
      at: entitlement?.grantedAt ?? null,
      amountCents: granted ? 0 : offer.priceCents,
      status: purchaseStatus(entitlement?.source, entitlement?.expiresAt),
      source: entitlement?.source || null,
    };
  }),
    ...paymentRows,
  ];

  const billing = {
    stripeCustomerId: text(customer.stripe_customer_id) || null,
    helcimCustomerCode: text(customer.helcim_customer_code) || null,
    spentCents: invoices
      .filter((invoice) => invoice.source === 'stripe' || invoice.source === 'helcim')
      .reduce((total, invoice) => total + invoice.amountCents, 0),
    invoices,
    offers: purchasableOffers().map((offer) => ({
      key: offer.key,
      title: offer.title,
      priceCents: offer.priceCents,
      owned: owned.has(offer.key) || owned.has('program'),
      viaProgram: !owned.has(offer.key) && owned.has('program'),
    })),
  };

  const progress = (progressResult.data ?? {}) as Row;
  const role = roleResult.data;
  const avatarResult = await supabaseServer
    .from('user_avatars')
    .select('updated_at')
    .eq('user_id', userId)
    .maybeSingle();
  const resourceIds = Array.isArray(meta.preferred_resources) ? meta.preferred_resources : [];
  const goalLines = text(progress.goals)
    .split('\n')
    .map((line) => line.trim())
    .filter(
      (line) =>
        line &&
        !line.startsWith('Preferred resources:') &&
        !line.startsWith('Experience:') &&
        !line.startsWith('Practice time:')
    );
  const onboarding = [
    ['Age', typeof meta.age === 'number' ? String(meta.age) : null],
    ['Pronouns', labelFor(ONBOARDING_PRONOUNS, text(meta.pronouns)) ?? null],
    ['Heard about QHRT', labelFor(ONBOARDING_REFERRALS, text(meta.referral_source)) ?? null],
    ['Facing', text(progress.presenting_concern_other) || null],
    ['Sleep', labelFor(ONBOARDING_SLEEP, text(progress.sleep_quality)) ?? null],
    ['Regulation', labelFor(ONBOARDING_REGULATION, text(progress.regulation_issue)) ?? null],
    ['Stress', typeof progress.stress_before === 'number' ? String(progress.stress_before) : null],
    [
      'Emotional intensity',
      typeof progress.emotional_intensity_before === 'number' ? String(progress.emotional_intensity_before) : null,
    ],
    ['Body tension', typeof progress.body_tension_before === 'number' ? String(progress.body_tension_before) : null],
    [
      'Preferred resources',
      resourceIds
        .map((id) => (typeof id === 'string' ? labelFor(ONBOARDING_RESOURCES, id) : undefined))
        .filter(Boolean)
        .join(', ') || null,
    ],
    ['Experience', labelFor(ONBOARDING_EXPERIENCE, text(meta.experience_level)) ?? null],
    ['Practice time', labelFor(ONBOARDING_PRACTICE_TIMES, text(meta.practice_time)) ?? null],
    ['Goals', goalLines.join('\n') || null],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));
  const name = fullNameFromUser({
    email: account.email,
    user_metadata: account.user_metadata as Record<string, unknown> | undefined,
  });

  return NextResponse.json({
    profile: {
      id: account.id,
      email: account.email ?? '',
      name,
      avatarAt: text(avatarResult.data?.updated_at) || text(meta.avatar_at) || null,
      onboarding,
      role: role?.role ?? 'user',
      tier: role?.admin_tier ?? null,
      joinedAt: account.created_at,
      lastSignInAt: account.last_sign_in_at,
      intakeCompleted: Boolean(progress.intake_completed),
      intakeDate: text(progress.intake_date) || null,
      concern: text(progress.presenting_concern) || text(progress.presenting_concern_other) || null,
      sleep: text(progress.sleep_quality) || null,
      goals: text(progress.goals) || null,
      stressBefore: typeof progress.stress_before === 'number' ? progress.stress_before : null,
      sessionsCompleted: typeof progress.sessions_completed === 'number' ? progress.sessions_completed : 0,
      lastSessionAt: text(progress.last_session_date) || null,
      avgStressBefore: typeof progress.avg_stress_before === 'number' ? progress.avg_stress_before : null,
      avgStressAfter: typeof progress.avg_stress_after === 'number' ? progress.avg_stress_after : null,
    },
    billing,
    logs: {
      journal: rowsOf(journalResult).map((row) => ({
        id: text(row.id),
        date: text(row.entry_date),
        title: text(row.title) || 'Journal entry',
        body: text(row.body),
        mood: typeof row.mood === 'number' ? row.mood : null,
      })),
      lessons: lessonRows.map((row) => ({
        id: text(row.id),
        title: lessonTitles.get(text(row.lesson_id)) || 'Lesson',
        at: text(row.completed_at),
      })),
      questionnaires: submissionRows.map((row) => {
        const result = row.result && typeof row.result === 'object' ? (row.result as Row) : {};
        return {
          id: text(row.id),
          title: assessmentTitles.get(text(row.assessment_id)) || 'Questionnaire',
          outcome: text(result.label) || text(result.title) || null,
          at: text(row.created_at),
        };
      }),
      reflections: rowsOf(reflectionsResult).map((row) => ({
        id: text(row.id),
        theme: text(row.theme_snapshot) || 'Reflection',
        status: text(row.status) || 'ACTIVE',
        at: text(row.updated_at) || text(row.created_at),
      })),
      moods: rowsOf(moodsResult).map((row) => ({
        id: text(row.id),
        score: typeof row.mood_score === 'number' ? row.mood_score : null,
        at: text(row.logged_at),
      })),
      ratings: rowsOf(ratingsResult).map((row) => ({
        id: text(row.id),
        rating: typeof row.rating === 'number' ? row.rating : null,
        at: text(row.created_at),
      })),
    },
  });
}
