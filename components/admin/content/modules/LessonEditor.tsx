'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { AssessmentDefinition } from '@/lib/assessments';
import type { GuideStep, LearningModule, LessonKind, PublishState } from '@/lib/modules';
import { isPlayableLesson, isReflectionLesson, parseLessonKind, publishState } from '@/lib/modules';
import { PublishBar } from '../shared/PublishBar';
import { AdminEditorSkeleton } from '@/components/admin/AdminLoaders';
import { BuilderShell } from '../BuilderShell';
import { designedStep, PresentationEditor } from './PresentationEditor';
import { ReflectionEditor, reflectionSteps } from './ReflectionEditor';
import { Toast } from '../shared/Toast';
import { newQuestionnairePath } from '../assessments/wizard';
import { Field, inputClass, smallButtonClass } from '../assessments/fields';

type LessonDraft = {
  id?: string;
  title: string;
  description: string;
  kind: LessonKind;
  assessmentId: string;
  isActive: boolean;
  steps: GuideStep[];
};

type PublishMeta = {
  state: PublishState;
  publishAt: string | null;
  hasDraft: boolean;
  draftPublishAt: string | null;
  position: number | null;
};

type SaveMode = 'draft' | 'now' | 'schedule';

const emptyStep = (): GuideStep => ({
  key: '',
  title: '',
  paragraphs: [],
  points: [],
  section: null,
  voiceover: '',
  domain: null,
});

function PresentationLoading() {
  return (
    <div role="status" aria-label="Loading" className="flex min-h-0 flex-1 animate-pulse">
      <aside className="my-3 mr-1 ml-3 flex w-48 shrink-0 flex-col rounded-2xl border border-foreground/10 bg-white p-3">
        <div className="mb-3 flex justify-end">
          <span className="size-8 rounded-full bg-default/40" />
        </div>
        <div className="flex items-start gap-2">
          <span className="mt-2 h-3 w-3 rounded-full bg-default/40" />
          <span className="aspect-video min-w-0 flex-1 rounded-lg bg-default/40" />
        </div>
      </aside>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="px-3 py-2">
          <div className="h-12 w-[28rem] max-w-full rounded-2xl border border-foreground/10 bg-white" />
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center px-8 py-6">
          <div className="flex h-full max-h-[36rem] w-full max-w-5xl items-center justify-center rounded-2xl bg-[#f0f2f4] px-16 py-16">
            <div className="aspect-video w-full rounded-sm bg-white shadow-[0_1px_3px_rgba(60,64,67,0.15)]" />
          </div>
        </div>
      </div>
      <aside className="my-3 mr-3 ml-1 flex w-72 shrink-0 flex-col overflow-hidden rounded-2xl border border-foreground/10 bg-white">
        <div className="flex flex-1 flex-col gap-5 px-4 py-4">
          <div className="flex flex-col gap-1.5">
            <span className="h-3 w-10 rounded-full bg-default/50" />
            <span className="h-9 rounded-xl bg-default/40" />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="h-3 w-16 rounded-full bg-default/50" />
            <span className="h-20 rounded-xl bg-default/40" />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="h-3 w-14 rounded-full bg-default/50" />
            <span className="h-36 rounded-xl bg-default/40" />
          </div>
        </div>
        <div className="mt-auto flex gap-2 border-t border-foreground/10 px-4 py-3">
          <span className="h-8 flex-1 rounded-lg bg-default/40" />
          <span className="h-8 flex-1 rounded-lg bg-primary/25" />
        </div>
      </aside>
    </div>
  );
}

const emptyLesson = (): LessonDraft => ({
  title: '',
  description: '',
  kind: 'guide',
  assessmentId: '',
  isActive: true,
  steps: [emptyStep()],
});

export function LessonEditor({ moduleId, lessonId }: { moduleId: string; lessonId: string }) {
  const router = useRouter();
  const isNew = lessonId === 'new';
  const [assessments, setAssessments] = useState<AssessmentDefinition[]>([]);
  const [lesson, setLesson] = useState<LessonDraft>(emptyLesson());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [moduleSlug, setModuleSlug] = useState('');
  const [meta, setMeta] = useState<PublishMeta>({
    state: 'draft',
    publishAt: null,
    hasDraft: false,
    draftPublishAt: null,
    position: null,
  });

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetch('/api/admin/modules'), fetch('/api/admin/assessments')]).then(
      async ([moduleRes, assessmentRes]) => {
        const moduleJson = await moduleRes.json();
        const assessmentJson = await assessmentRes.json();
        if (cancelled) return;
        setAssessments(assessmentJson.assessments ?? []);
        const found = (moduleJson.modules as LearningModule[] | undefined)?.find((item) => item.id === moduleId);
        if (!found) {
          router.replace('/content?tab=modules');
          return;
        }
        setModuleSlug(found.slug);
        if (!isNew) {
          const item = found.lessons.find((entry) => entry.id === lessonId);
          if (!item) {
            router.replace(`/content/modules/${moduleId}`);
            return;
          }
          const copy = item.draft;
          const loaded = copy?.steps ?? item.steps;
          setLesson({
            id: item.id,
            title: copy?.title ?? item.title,
            description: (copy ? copy.description : item.description) ?? '',
            kind: copy?.kind ?? item.kind,
            assessmentId: item.assessmentId ?? '',
            isActive: item.isActive,
            steps: isReflectionLesson(loaded) ? reflectionSteps(loaded) : loaded.length > 0 ? loaded : [emptyStep()],
          });
          setMeta({
            state: publishState(item),
            publishAt: item.publishAt,
            hasDraft: Boolean(copy),
            draftPublishAt: copy?.publishAt ?? null,
            position: item.position,
          });
        }
        setLoading(false);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [isNew, lessonId, moduleId, router]);

  useEffect(() => {
    if (!isNew) return;
    const type = new URLSearchParams(window.location.search).get('type');
    if (type === 'presentation') {
      setLesson((current) =>
        current.title.trim() ? current : { ...current, kind: 'presentation', steps: [designedStep(1)] }
      );
    } else if (type === 'assessment') {
      router.replace(newQuestionnairePath(moduleId));
    }
  }, [isNew, moduleId, router]);

  const save = async (mode: SaveMode, publishAt?: string): Promise<{ position: number | null } | null> => {
    setSaving(true);
    const steps = lesson.steps
      .map((step, index) => ({
        key: step.key.trim() || `slide_${index + 1}`,
        title: step.title.trim() || ((step.blocks?.length ?? 0) > 0 ? `Slide ${index + 1}` : ''),
        paragraphs: step.paragraphs.map((line) => line.trim()).filter(Boolean),
        points: step.points.map((line) => line.trim()).filter(Boolean),
        section: step.section?.trim() || null,
        voiceover: step.voiceover.trim(),
        domain: step.domain?.trim() || null,
        background: step.background ?? null,
        blocks: step.blocks ?? [],
      }))
      .filter((step) => step.title || step.blocks.length > 0 || step.key.startsWith('reflection-'));
    const res = await fetch('/api/admin/modules/lessons', {
      method: lesson.id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: lesson.id,
        moduleId,
        title: lesson.title,
        description: lesson.description,
        kind: lesson.kind,
        assessmentId: lesson.assessmentId,
        steps,
        publish: mode,
        publishAt,
      }),
    });
    const json = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setToast({ message: json.error ?? 'Could not save chapter', type: 'error' });
      return null;
    }
    if (mode !== 'draft') {
      router.push(`/content/modules/${moduleId}`);
      return null;
    }
    const position = typeof json.position === 'number' ? json.position : meta.position;
    if (!lesson.id && typeof json.id === 'string') {
      setLesson((current) => ({ ...current, id: json.id }));
      router.replace(`/content/modules/${moduleId}/lessons/${json.id}`);
    }
    const holds = meta.state === 'live' && isPlayableLesson(lesson.kind);
    setMeta((current) => ({ ...current, position, hasDraft: holds }));
    setToast({
      message: holds ? 'Draft saved. Members still see the published version.' : 'Saved',
      type: 'success',
    });
    return { position };
  };

  const discard = async () => {
    if (!lesson.id) return;
    setSaving(true);
    const res = await fetch('/api/admin/modules/lessons', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: lesson.id, publish: 'discard' }),
    });
    setSaving(false);
    if (!res.ok) {
      setToast({ message: 'Could not discard changes', type: 'error' });
      return;
    }
    window.location.reload();
  };

  const preview = async () => {
    const tab = window.open('about:blank', '_blank');
    const saved = await save('draft');
    if (!saved?.position || !moduleSlug) {
      tab?.close();
      return;
    }
    const href = `/modules/${encodeURIComponent(moduleSlug)}/${saved.position}?preview=1`;
    if (tab) tab.location.href = href;
    else window.open(href, '_blank');
  };

  const reflection = isReflectionLesson(lesson.steps);
  const slides = lesson.kind === 'presentation' && !reflection;
  const canPreview = isPlayableLesson(lesson.kind) && !reflection;
  const publishBar = (layout: 'row' | 'stack') => (
    <PublishBar
      layout={layout}
      isNew={!lesson.id}
      state={meta.state}
      publishAt={meta.publishAt}
      hasDraft={meta.hasDraft}
      draftPublishAt={meta.draftPublishAt}
      holdsDraft={isPlayableLesson(lesson.kind)}
      saving={saving}
      disabled={!lesson.title.trim()}
      onSaveDraft={() => void save('draft')}
      onPublishNow={() => void save('now')}
      onSchedule={(iso) => void save('schedule', iso)}
      onDiscard={() => void discard()}
      onPreview={canPreview ? () => void preview() : undefined}
      onCancel={() => router.push(`/content/modules/${moduleId}`)}
    />
  );

  const selectedQuestionnaire = assessments.find((item) => item.id === lesson.assessmentId);

  return (
    <BuilderShell
      canvas={slides}
      workspace={slides}
      title={
        reflection
          ? lesson.title || 'Edit QHRT reflection'
          : slides
            ? isNew
              ? 'New presentation'
              : lesson.title || 'Edit presentation'
            : isNew
              ? 'New chapter'
              : lesson.title || 'Edit chapter'
      }
      subtitle={
        reflection
          ? 'Guided QHRT Reflection. Members choose a theme, then go through these screens with voice guidance.'
          : lesson.kind === 'guide'
            ? 'A practice is a short sequence of steps people follow in this chapter.'
            : lesson.kind === 'assessment'
              ? 'This chapter opens the questionnaire people complete in this module.'
              : undefined
      }
      actions={loading || slides ? null : publishBar('row')}
    >
      {loading ? (
        slides ? (
          <PresentationLoading />
        ) : (
          <AdminEditorSkeleton />
        )
      ) : (
        <div className={slides ? 'flex min-h-0 flex-1 flex-col' : 'flex flex-col gap-4'}>
          {slides || reflection ? null : (
          <div className="flex flex-col gap-4">
          <Field label="Module title" required>
            <input
              className={inputClass}
              value={lesson.title}
              onChange={(event) => setLesson({ ...lesson, title: event.target.value })}
            />
          </Field>
          <Field label="Description">
            <input
              className={inputClass}
              value={lesson.description}
              onChange={(event) => setLesson({ ...lesson, description: event.target.value })}
            />
          </Field>
          <Field label="Type">
            <select
              className={inputClass}
              value={lesson.kind}
              onChange={(event) => {
                const kind = parseLessonKind(event.target.value);
                const blank = lesson.steps.every((step) => !step.title.trim() && (step.blocks?.length ?? 0) === 0);
                if (kind === 'presentation' && blank) {
                  setLesson({ ...lesson, kind, steps: [designedStep(1)] });
                  return;
                }
                setLesson({ ...lesson, kind });
              }}
            >
              <option value="guide">Practice</option>
              <option value="assessment">Questionnaire</option>
              <option value="presentation">Presentation</option>
            </select>
          </Field>
          </div>
          )}
          {reflection ? (
            <ReflectionEditor
              title={lesson.title}
              description={lesson.description}
              steps={lesson.steps}
              onDetails={(patch) => setLesson({ ...lesson, ...patch })}
              onChange={(steps) => setLesson({ ...lesson, steps })}
            />
          ) : lesson.kind === 'assessment' ? (
            selectedQuestionnaire ? (
              <p className="text-sm text-muted">
                Opens{' '}
                <Link className="text-foreground underline" href={`/content/assessments/${selectedQuestionnaire.id}`}>
                  {selectedQuestionnaire.title}
                </Link>
                .
              </p>
            ) : (
              <p className="text-sm text-muted">This chapter does not have its questionnaire yet.</p>
            )
          ) : slides ? (
            <PresentationEditor
              steps={lesson.steps}
              title={lesson.title}
              description={lesson.description}
              saving={saving}
              onChange={(steps) => setLesson({ ...lesson, steps })}
              onDetails={(patch) => setLesson({ ...lesson, ...patch })}
              onCancel={() => router.push(`/content/modules/${moduleId}`)}
              onSave={() => void save('now')}
              onError={(message) => setToast({ message, type: 'error' })}
              footer={publishBar('stack')}
            />
          ) : (
            <div className="flex flex-col gap-3">
              {lesson.steps.map((step, index) => (
                <div key={index} className="flex flex-col gap-2 rounded-lg bg-default/30 p-4">
                  <Field label="Key" hint="Reflection screens use a key that starts with reflection-. That lesson opens theme selection.">
                    <input
                      className={inputClass}
                      value={step.key}
                      onChange={(event) => {
                        const steps = lesson.steps.slice();
                        steps[index] = { ...step, key: event.target.value };
                        setLesson({ ...lesson, steps });
                      }}
                    />
                  </Field>
                  {step.key.startsWith('reflection-') ? (
                    <Field label="Theme domain" hint="Set on the first reflection screen. Example: SLEEP or LIFE_TRANSITIONS.">
                      <input
                        className={inputClass}
                        value={step.domain ?? ''}
                        onChange={(event) => {
                          const steps = lesson.steps.slice();
                          steps[index] = { ...step, domain: event.target.value || null };
                          setLesson({ ...lesson, steps });
                        }}
                      />
                    </Field>
                  ) : null}
                  {step.key.startsWith('reflection-') ? (
                    <Field label="Section" hint="On a reflection screen, this is the continue button.">
                      <input
                        className={inputClass}
                        value={step.section ?? ''}
                        onChange={(event) => {
                          const steps = lesson.steps.slice();
                          steps[index] = { ...step, section: event.target.value || null };
                          setLesson({ ...lesson, steps });
                        }}
                      />
                    </Field>
                  ) : null}
                  <Field label={`Step ${index + 1}`}>
                    <input
                      className={inputClass}
                      value={step.title}
                      onChange={(event) => {
                        const steps = lesson.steps.slice();
                        steps[index] = { ...step, title: event.target.value };
                        setLesson({ ...lesson, steps });
                      }}
                    />
                  </Field>
                  <Field label="On-screen text" hint="One paragraph per line. Keep this short, like a slide.">
                    <textarea
                      className={inputClass}
                      rows={3}
                      value={step.paragraphs.join('\n')}
                      onChange={(event) => {
                        const steps = lesson.steps.slice();
                        steps[index] = { ...step, paragraphs: event.target.value.split('\n') };
                        setLesson({ ...lesson, steps });
                      }}
                    />
                  </Field>
                  <Field label="Points" hint="One point per line.">
                    <textarea
                      className={inputClass}
                      rows={3}
                      value={step.points.join('\n')}
                      onChange={(event) => {
                        const steps = lesson.steps.slice();
                        steps[index] = { ...step, points: event.target.value.split('\n') };
                        setLesson({ ...lesson, steps });
                      }}
                    />
                  </Field>
                </div>
              ))}
              <button
                type="button"
                className={smallButtonClass}
                onClick={() => setLesson({ ...lesson, steps: [...lesson.steps, emptyStep()] })}
              >
                Add step
              </button>
            </div>
          )}
        </div>
      )}
      {toast ? <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} /> : null}
    </BuilderShell>
  );
}
