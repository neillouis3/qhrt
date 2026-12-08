import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { supabaseServer } from '@/lib/supabaseClient';
import { logAdminAction, readAdmin, requireOwner } from '@/lib/adminAccess';
import { apiError, missingColumn, schemaMissingResponse } from '@/lib/apiError';
import { isPlayableLesson, parseGuideSteps, parseLessonKind, type LessonKind } from '@/lib/modules';

const TAG = '[api/admin/modules/lessons]';

function lessonPayload(body: Record<string, unknown>, kind: LessonKind) {
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const assessmentId = typeof body.assessmentId === 'string' && body.assessmentId ? body.assessmentId : null;
  const steps = isPlayableLesson(kind) ? parseGuideSteps(body.steps) : [];
  return { title, description: description || null, assessmentId, steps };
}

function kindRejected(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const message = (error.message ?? '').toLowerCase();
  return error.code === '23514' || message.includes('module_lessons_kind_check');
}

type PublishMode = 'draft' | 'now' | 'schedule' | 'discard';

function publishMode(body: Record<string, unknown>): PublishMode | null {
  const mode = body.publish;
  return mode === 'draft' || mode === 'now' || mode === 'schedule' || mode === 'discard' ? mode : null;
}

/** A future ISO time, or an error message. */
function scheduleTime(body: Record<string, unknown>): { at: string } | { error: string } {
  const raw = typeof body.publishAt === 'string' ? body.publishAt : '';
  const at = Date.parse(raw);
  if (!raw || Number.isNaN(at)) return { error: 'Pick a date and time to publish.' };
  if (at <= Date.now() + 60_000) return { error: 'Pick a time in the future, or publish now.' };
  return { at: new Date(at).toISOString() };
}

const NEEDS_045 = () => schemaMissingResponse('Drafts and scheduling', 'supabase/045_content_publishing.sql');

const CLEAR_DRAFT = { draft: null, draft_saved_at: null, draft_publish_at: null };

export async function POST(request: NextRequest) {
  const actor = await readAdmin(request);
  if (actor instanceof NextResponse) return actor;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const moduleId = typeof body.moduleId === 'string' ? body.moduleId : '';
    const kind: LessonKind = parseLessonKind(body.kind);
    const fields = lessonPayload(body, kind);
    if (!moduleId || !fields.title) return NextResponse.json({ error: 'Title is required.' }, { status: 400 });
    if (kind === 'assessment' && !fields.assessmentId) {
      return NextResponse.json({ error: 'Choose a questionnaire for this chapter.' }, { status: 400 });
    }
    if (isPlayableLesson(kind) && fields.steps.length === 0) {
      return NextResponse.json({ error: 'Add at least one slide.' }, { status: 400 });
    }

    const { data: existing } = await supabaseServer
      .from('module_lessons')
      .select('position')
      .eq('module_id', moduleId);
    const position = (existing ?? []).reduce((max, row) => Math.max(max, Number(row.position) || 0), 0) + 1;

    const mode = publishMode(body);
    let publishAt: string | null = null;
    if (mode === 'schedule') {
      const when = scheduleTime(body);
      if ('error' in when) return NextResponse.json({ error: when.error }, { status: 400 });
      publishAt = when.at;
    }

    const row: Record<string, unknown> = {
      module_id: moduleId,
      position,
      title: fields.title,
      description: fields.description,
      kind,
      assessment_id: kind === 'assessment' ? fields.assessmentId : null,
      steps: fields.steps,
      is_active: mode ? mode !== 'draft' : body.isActive !== false,
      ...(publishAt ? { publish_at: publishAt } : {}),
    };
    const insert = (values: Record<string, unknown>) =>
      supabaseServer.from('module_lessons').insert(values).select('id, position').single();
    let { data, error } = await insert(row);
    if (error && kind === 'presentation' && kindRejected(error)) {
      const retry = await insert({ ...row, kind: 'guide' });
      data = retry.data;
      error = retry.error;
    }
    if (error && publishAt && missingColumn(error)) return NEEDS_045();
    if (error) return apiError(error, `${TAG} POST`);
    await logAdminAction(actor.id, 'chapter.create', `Added the chapter ${fields.title}.`);
    return NextResponse.json({ success: true, id: data?.id, position: data?.position }, { status: 201 });
  } catch (err) {
    return apiError(err, `${TAG} POST`);
  }
}

export async function PUT(request: NextRequest) {
  const actor = await readAdmin(request);
  if (actor instanceof NextResponse) return actor;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const id = typeof body.id === 'string' ? body.id : '';
    const mode = publishMode(body);

    if (mode === 'discard') {
      if (!id) return NextResponse.json({ error: 'Missing chapter.' }, { status: 400 });
      const { error } = await supabaseServer.from('module_lessons').update(CLEAR_DRAFT).eq('id', id);
      if (error && missingColumn(error)) return NEEDS_045();
      if (error) return apiError(error, `${TAG} PUT discard`);
      await logAdminAction(actor.id, 'chapter.discard', 'Discarded unpublished chapter changes.');
      return NextResponse.json({ success: true });
    }

    const kind: LessonKind = parseLessonKind(body.kind);
    const fields = lessonPayload(body, kind);
    if (!id || !fields.title) return NextResponse.json({ error: 'Title is required.' }, { status: 400 });
    if (mode) return saveWithMode(actor.id, id, kind, fields, mode, body);
    if (kind === 'assessment' && !fields.assessmentId) {
      return NextResponse.json({ error: 'Choose a questionnaire for this chapter.' }, { status: 400 });
    }
    if (isPlayableLesson(kind) && fields.steps.length === 0) {
      return NextResponse.json({ error: 'Add at least one slide.' }, { status: 400 });
    }

    const patch = {
      title: fields.title,
      description: fields.description,
      kind,
      assessment_id: kind === 'assessment' ? fields.assessmentId : null,
      steps: fields.steps,
      is_active: body.isActive !== false,
      updated_at: new Date().toISOString(),
    };
    let { error } = await supabaseServer.from('module_lessons').update(patch).eq('id', id);
    if (error && kind === 'presentation' && kindRejected(error)) {
      const retry = await supabaseServer.from('module_lessons').update({ ...patch, kind: 'guide' }).eq('id', id);
      error = retry.error;
    }
    if (error) return apiError(error, `${TAG} PUT`);
    await logAdminAction(actor.id, 'chapter.update', `Updated the chapter ${fields.title}.`);
    return NextResponse.json({ success: true });
  } catch (err) {
    return apiError(err, `${TAG} PUT`);
  }
}

async function saveWithMode(
  actorId: string,
  id: string,
  kind: LessonKind,
  fields: ReturnType<typeof lessonPayload>,
  mode: Exclude<PublishMode, 'discard'>,
  body: Record<string, unknown>
) {
  let publishAt: string | null = null;
  if (mode === 'schedule') {
    const when = scheduleTime(body);
    if ('error' in when) return NextResponse.json({ error: when.error }, { status: 400 });
    publishAt = when.at;
  }

  const current = await supabaseServer
    .from('module_lessons')
    .select('id, kind, is_active, publish_at, draft_publish_at')
    .eq('id', id)
    .maybeSingle();
  if (current.error && missingColumn(current.error)) {
    if (mode !== 'now') return NEEDS_045();
  } else if (current.error) {
    return apiError(current.error, `${TAG} PUT`);
  }
  if (!current.error && !current.data) return NextResponse.json({ error: 'Chapter not found.' }, { status: 404 });

  const row = current.data;
  const live =
    Boolean(row?.is_active) && (!row?.publish_at || Date.parse(String(row.publish_at)) <= Date.now());
  const now = new Date().toISOString();
  const liveFields = {
    title: fields.title,
    description: fields.description,
    kind,
    assessment_id: kind === 'assessment' ? fields.assessmentId : null,
    steps: fields.steps,
    updated_at: now,
  };

  let patch: Record<string, unknown>;
  let summary: string;
  if (live && mode !== 'now' && isPlayableLesson(kind)) {
    patch = {
      draft: { title: fields.title, description: fields.description, kind, steps: fields.steps },
      draft_saved_at: now,
      draft_publish_at: mode === 'schedule' ? publishAt : (row?.draft_publish_at ?? null),
    };
    summary =
      mode === 'schedule'
        ? `Scheduled changes to the chapter ${fields.title}.`
        : `Saved draft changes to the chapter ${fields.title}.`;
  } else if (mode === 'now') {
    patch = { ...liveFields, is_active: true, publish_at: null, ...CLEAR_DRAFT };
    summary = `Published the chapter ${fields.title}.`;
  } else if (mode === 'schedule') {
    patch = { ...liveFields, is_active: true, publish_at: publishAt, ...CLEAR_DRAFT };
    summary = `Scheduled the chapter ${fields.title}.`;
  } else {
    patch = { ...liveFields, ...CLEAR_DRAFT };
    summary = `Saved the chapter ${fields.title}.`;
  }

  const update = (values: Record<string, unknown>) =>
    supabaseServer.from('module_lessons').update(values).eq('id', id);
  let { error } = await update(patch);
  if (error && kind === 'presentation' && kindRejected(error) && 'kind' in patch) {
    error = (await update({ ...patch, kind: 'guide' })).error;
  }
  if (error && missingColumn(error) && mode === 'now') {
    error = (await update({ ...liveFields, is_active: true })).error;
  }
  if (error && missingColumn(error)) return NEEDS_045();
  if (error) return apiError(error, `${TAG} PUT`);
  await logAdminAction(actorId, 'chapter.update', summary);
  return NextResponse.json({ success: true });
}

export async function PATCH(request: NextRequest) {
  const actor = await readAdmin(request);
  if (actor instanceof NextResponse) return actor;

  try {
    const body = await request.json();
    if (Array.isArray(body?.order)) {
      const order = body.order.filter((value: unknown): value is string => typeof value === 'string' && value.length > 0);
      if (order.length === 0 || new Set(order).size !== order.length) {
        return NextResponse.json({ error: 'Invalid move.' }, { status: 400 });
      }
      const { data: rows, error: readError } = await supabaseServer
        .from('module_lessons')
        .select('id, module_id')
        .in('id', order);
      if (readError) return apiError(readError, `${TAG} PATCH`);
      if (!rows || rows.length !== order.length) {
        return NextResponse.json({ error: 'Invalid move.' }, { status: 400 });
      }
      const moduleId = rows[0]?.module_id;
      if (!moduleId || rows.some((row) => row.module_id !== moduleId)) {
        return NextResponse.json({ error: 'Invalid move.' }, { status: 400 });
      }
      const { data: all, error: allError } = await supabaseServer
        .from('module_lessons')
        .select('id')
        .eq('module_id', moduleId);
      if (allError) return apiError(allError, `${TAG} PATCH`);
      if ((all ?? []).length !== order.length) {
        return NextResponse.json({ error: 'Invalid move.' }, { status: 400 });
      }
      const now = new Date().toISOString();
      for (let index = 0; index < order.length; index += 1) {
        const parked = await supabaseServer
          .from('module_lessons')
          .update({ position: 100000 + index, updated_at: now })
          .eq('id', order[index]);
        if (parked.error) return apiError(parked.error, `${TAG} PATCH`);
      }
      for (let index = 0; index < order.length; index += 1) {
        const placed = await supabaseServer
          .from('module_lessons')
          .update({ position: index + 1, updated_at: now })
          .eq('id', order[index]);
        if (placed.error) return apiError(placed.error, `${TAG} PATCH`);
      }
      await logAdminAction(actor.id, 'chapter.reorder', 'Reordered chapters.');
      return NextResponse.json({ success: true });
    }

    const id = typeof body?.id === 'string' ? body.id : '';
    if (id && typeof body?.isActive === 'boolean') {
      const visibility = { is_active: body.isActive, updated_at: new Date().toISOString() };
      let { error } = await supabaseServer
        .from('module_lessons')
        .update({ ...visibility, publish_at: null })
        .eq('id', id);
      if (error && missingColumn(error)) {
        error = (await supabaseServer.from('module_lessons').update(visibility).eq('id', id)).error;
      }
      if (error) return apiError(error, `${TAG} PATCH`);
      await logAdminAction(
        actor.id,
        'chapter.visibility',
        body.isActive ? 'Showed a chapter to members.' : 'Hid a chapter from members.'
      );
      return NextResponse.json({ success: true });
    }

    const direction = body?.direction === 'up' || body?.direction === 'down' ? body.direction : null;
    if (!id || !direction) return NextResponse.json({ error: 'Invalid move.' }, { status: 400 });

    const { data: lesson, error: readError } = await supabaseServer
      .from('module_lessons')
      .select('id, module_id, position')
      .eq('id', id)
      .single();
    if (readError || !lesson) return NextResponse.json({ error: 'Lesson not found.' }, { status: 404 });

    const nextPosition = lesson.position + (direction === 'up' ? -1 : 1);
    if (nextPosition < 1) return NextResponse.json({ success: true });

    const { data: other } = await supabaseServer
      .from('module_lessons')
      .select('id, position')
      .eq('module_id', lesson.module_id)
      .eq('position', nextPosition)
      .maybeSingle();
    if (!other) return NextResponse.json({ success: true });

    const temp = 100000 + lesson.position;
    const now = new Date().toISOString();
    const first = await supabaseServer.from('module_lessons').update({ position: temp, updated_at: now }).eq('id', lesson.id);
    if (first.error) return apiError(first.error, `${TAG} PATCH`);
    const second = await supabaseServer
      .from('module_lessons')
      .update({ position: lesson.position, updated_at: now })
      .eq('id', other.id);
    if (second.error) return apiError(second.error, `${TAG} PATCH`);
    const third = await supabaseServer
      .from('module_lessons')
      .update({ position: nextPosition, updated_at: now })
      .eq('id', lesson.id);
    if (third.error) return apiError(third.error, `${TAG} PATCH`);
    return NextResponse.json({ success: true });
  } catch (err) {
    return apiError(err, `${TAG} PATCH`);
  }
}

export async function DELETE(request: NextRequest) {
  const actor = await requireOwner(request);
  if (actor instanceof NextResponse) return actor;

  try {
    const body = await request.json();
    const id = typeof body?.id === 'string' ? body.id : '';
    if (!id) return NextResponse.json({ error: 'Missing lesson.' }, { status: 400 });
    const { error } = await supabaseServer.from('module_lessons').delete().eq('id', id);
    if (error) return apiError(error, `${TAG} DELETE`);
    await logAdminAction(actor.id, 'chapter.delete', 'Deleted a chapter.');
    return NextResponse.json({ success: true });
  } catch (err) {
    return apiError(err, `${TAG} DELETE`);
  }
}
