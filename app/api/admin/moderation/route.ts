import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { logAdminAction, readAdmin } from '@/lib/adminAccess';
import { apiError, missingRelation } from '@/lib/apiError';
import { supabaseServer } from '@/lib/supabaseClient';

export type TestimonialStatus = 'pending' | 'approved' | 'hidden';
export type FaqStatus = 'new' | 'answered' | 'archived';

export interface ModerationTestimonial {
  id: string;
  name: string;
  body: string;
  status: TestimonialStatus;
  createdAt: string;
  reviewedAt: string | null;
}

export interface ModerationQuestion {
  id: string;
  name: string;
  email: string;
  question: string;
  status: FaqStatus;
  answer: string | null;
  answeredAt: string | null;
  createdAt: string;
}

function missingColumn(error: { code?: string } | null): boolean {
  return error?.code === '42703' || error?.code === 'PGRST204';
}

async function loadTestimonials(): Promise<{ items: ModerationTestimonial[]; legacy: boolean }> {
  const full = await supabaseServer
    .from('testimonials')
    .select('id, name, body, published, status, created_at, reviewed_at')
    .order('created_at', { ascending: false })
    .limit(300);
  if (!full.error) {
    return {
      legacy: false,
      items: (full.data ?? []).map((row) => ({
        id: String(row.id),
        name: String(row.name ?? ''),
        body: String(row.body ?? ''),
        status: row.status === 'approved' || row.status === 'hidden' ? row.status : 'pending',
        createdAt: String(row.created_at),
        reviewedAt: typeof row.reviewed_at === 'string' ? row.reviewed_at : null,
      })),
    };
  }
  if (missingRelation(full.error)) return { items: [], legacy: true };
  if (!missingColumn(full.error)) throw full.error;

  const basic = await supabaseServer
    .from('testimonials')
    .select('id, name, body, published, created_at')
    .order('created_at', { ascending: false })
    .limit(300);
  if (basic.error) throw basic.error;
  return {
    legacy: true,
    items: (basic.data ?? []).map((row) => ({
      id: String(row.id),
      name: String(row.name ?? ''),
      body: String(row.body ?? ''),
      status: row.published ? 'approved' : 'pending',
      createdAt: String(row.created_at),
      reviewedAt: null,
    })),
  };
}

async function loadQuestions(): Promise<{ items: ModerationQuestion[]; legacy: boolean }> {
  const full = await supabaseServer
    .from('faq_questions')
    .select('id, name, email, question, status, answer, answered_at, created_at')
    .order('created_at', { ascending: false })
    .limit(300);
  if (!full.error) {
    return {
      legacy: false,
      items: (full.data ?? []).map((row) => ({
        id: String(row.id),
        name: String(row.name ?? ''),
        email: String(row.email ?? ''),
        question: String(row.question ?? ''),
        status: row.status === 'answered' || row.status === 'archived' ? row.status : 'new',
        answer: typeof row.answer === 'string' ? row.answer : null,
        answeredAt: typeof row.answered_at === 'string' ? row.answered_at : null,
        createdAt: String(row.created_at),
      })),
    };
  }
  if (missingRelation(full.error)) return { items: [], legacy: true };
  if (!missingColumn(full.error)) throw full.error;

  const basic = await supabaseServer
    .from('faq_questions')
    .select('id, name, email, question, created_at')
    .order('created_at', { ascending: false })
    .limit(300);
  if (basic.error) throw basic.error;
  return {
    legacy: true,
    items: (basic.data ?? []).map((row) => ({
      id: String(row.id),
      name: String(row.name ?? ''),
      email: String(row.email ?? ''),
      question: String(row.question ?? ''),
      status: 'new',
      answer: null,
      answeredAt: null,
      createdAt: String(row.created_at),
    })),
  };
}

export async function GET(request: NextRequest) {
  const admin = await readAdmin(request);
  if (admin instanceof NextResponse) return admin;

  try {
    const [testimonials, questions] = await Promise.all([loadTestimonials(), loadQuestions()]);
    const pending =
      testimonials.items.filter((item) => item.status === 'pending').length +
      questions.items.filter((item) => item.status === 'new').length;
    if (request.nextUrl.searchParams.get('count') === '1') {
      return NextResponse.json({ pending });
    }
    return NextResponse.json({
      testimonials: testimonials.items,
      questions: questions.items,
      pending,
      schemaMissing: testimonials.legacy || questions.legacy,
    });
  } catch (err) {
    return apiError(err, '[api/admin/moderation] GET');
  }
}

export async function PATCH(request: NextRequest) {
  const admin = await readAdmin(request);
  if (admin instanceof NextResponse) return admin;

  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const id = typeof body.id === 'string' ? body.id : '';
    if (!id) return NextResponse.json({ error: 'ID is required.' }, { status: 400 });
    const now = new Date().toISOString();

    if (body.kind === 'testimonial') {
      const status: TestimonialStatus =
        body.status === 'approved' || body.status === 'hidden' ? body.status : 'pending';
      let { data, error } = await supabaseServer
        .from('testimonials')
        .update({ status, published: status === 'approved', reviewed_at: now, reviewed_by: admin.id })
        .eq('id', id)
        .select('name')
        .single();
      if (missingColumn(error)) {
        ({ data, error } = await supabaseServer
          .from('testimonials')
          .update({ published: status === 'approved' })
          .eq('id', id)
          .select('name')
          .single());
      }
      if (error) return apiError(error, '[api/admin/moderation] PATCH testimonial');
      const verb = status === 'approved' ? 'Approved' : status === 'hidden' ? 'Hid' : 'Reopened';
      void logAdminAction(admin.id, 'moderation.testimonial', `${verb} testimonial from ${data?.name || 'a visitor'}`);
      return NextResponse.json({ ok: true, status, reviewedAt: now });
    }

    if (body.kind === 'faq') {
      const status: FaqStatus = body.status === 'answered' || body.status === 'archived' ? body.status : 'new';
      const answer = typeof body.answer === 'string' ? body.answer.trim().slice(0, 4000) : '';
      if (status === 'answered' && !answer) {
        return NextResponse.json({ error: 'Write an answer first.' }, { status: 400 });
      }
      const patch: Record<string, unknown> = { status };
      if (status === 'answered') {
        patch.answer = answer;
        patch.answered_at = now;
        patch.answered_by = admin.id;
      }
      const { data, error } = await supabaseServer
        .from('faq_questions')
        .update(patch)
        .eq('id', id)
        .select('email')
        .single();
      if (error) {
        if (missingColumn(error)) {
          return NextResponse.json(
            { error: 'Run supabase/039_moderation.sql in the Supabase SQL Editor to answer questions here.' },
            { status: 503 }
          );
        }
        return apiError(error, '[api/admin/moderation] PATCH faq');
      }
      const verb = status === 'answered' ? 'Answered' : status === 'archived' ? 'Archived' : 'Reopened';
      void logAdminAction(admin.id, 'moderation.faq', `${verb} FAQ question from ${data?.email || 'a visitor'}`);
      return NextResponse.json({ ok: true, status, answeredAt: status === 'answered' ? now : null });
    }

    return NextResponse.json({ error: 'Unknown item type.' }, { status: 400 });
  } catch (err) {
    return apiError(err, '[api/admin/moderation] PATCH');
  }
}

export async function DELETE(request: NextRequest) {
  const admin = await readAdmin(request);
  if (admin instanceof NextResponse) return admin;

  const id = request.nextUrl.searchParams.get('id') ?? '';
  const kind = request.nextUrl.searchParams.get('kind');
  const table = kind === 'faq' ? 'faq_questions' : kind === 'testimonial' ? 'testimonials' : null;
  if (!id || !table) return NextResponse.json({ error: 'ID and type are required.' }, { status: 400 });

  const { error } = await supabaseServer.from(table).delete().eq('id', id);
  if (error) return apiError(error, '[api/admin/moderation] DELETE');
  void logAdminAction(admin.id, 'moderation.delete', `Deleted a ${kind === 'faq' ? 'FAQ question' : 'testimonial'}`);
  return NextResponse.json({ ok: true });
}
