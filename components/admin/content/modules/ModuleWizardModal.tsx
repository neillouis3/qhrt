'use client';

import { useEffect, useRef, useState } from 'react';
import Modal from '@/components/ui/Modal';
import { slugify } from '@/lib/modules';
import type { LearningModule } from '@/lib/modules';
import type { BadgeLook, ModuleBadge } from '@/lib/moduleBadges';
import { BadgeInfo, BadgeStudio } from './BadgeStudio';
import { ChapterMakeTiles } from './ChapterMakeTiles';
import { ModulePreview } from './ModulePreview';
import { resizeBadgeFile } from '@/lib/resizeBadge';
import { Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../assessments/fields';

type Step = 'details' | 'badge' | 'chapters';

export function ModuleWizardModal({
  isOpen,
  mode,
  module = null,
  onClose,
  onFinish,
}: {
  isOpen: boolean;
  mode: 'create' | 'edit';
  module?: LearningModule | null;
  onClose: () => void;
  onFinish: (moduleId: string) => void;
}) {
  const editing = mode === 'edit';
  const [step, setStep] = useState<Step>('details');
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [moduleId, setModuleId] = useState<string | null>(null);
  const [badge, setBadge] = useState<ModuleBadge>({ preset: 'star', imageUrl: null, updatedAt: null });
  const [badgeBusy, setBadgeBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setStep('details');
    setTitle('');
    setSlug('');
    setSlugTouched(false);
    setDescription('');
    setIsActive(true);
    setModuleId(null);
    setBadge({ preset: 'star', imageUrl: null, updatedAt: null });
    setBadgeBusy(false);
    setSaving(false);
    setError(null);
  };

  useEffect(() => {
    if (!isOpen) return;
    if (editing && module) {
      setStep('details');
      setTitle(module.title);
      setSlug(module.slug);
      setSlugTouched(true);
      setDescription(module.description ?? '');
      setIsActive(module.isActive);
      setModuleId(module.id);
      setBadge(module.badge ?? { preset: 'star', imageUrl: null, updatedAt: null });
      setError(null);
      return;
    }
    if (!editing) reset();
    // Create starts empty each time the modal opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hydrate from the open module, not on every keystroke
  }, [isOpen, editing, module?.id]);

  const close = () => {
    reset();
    onClose();
  };

  const finish = (id: string) => {
    reset();
    onFinish(id);
  };

  const saveDetails = async () => {
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Add a title first.');
      return;
    }
    setSaving(true);
    setError(null);
    const res = await fetch('/api/admin/modules', {
      method: moduleId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: moduleId ?? undefined,
        title: trimmed,
        slug,
        description,
        isActive,
      }),
    });
    const json = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok || !json.module?.id) {
      setError(typeof json.error === 'string' ? json.error : 'Could not save module');
      return;
    }
    setModuleId(json.module.id as string);
    if (json.module.badge) setBadge(json.module.badge as ModuleBadge);
    setStep('badge');
  };

  const applyBadgeResponse = async (res: Response) => {
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.badge) {
      setError(typeof json.error === 'string' ? json.error : 'Could not update the badge');
      return;
    }
    setError(null);
    setBadge(json.badge as ModuleBadge);
  };

  const lookTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (lookTimer.current) clearTimeout(lookTimer.current);
    };
  }, []);

  const saveBadgeLook = (next: BadgeLook) => {
    setBadge((current) => ({
      ...current,
      preset: next.preset,
      from: next.from,
      to: next.to,
      shape: next.shape,
      iconScale: next.iconScale,
      imageUrl: next.preset === current.preset ? current.imageUrl : null,
    }));
    if (!moduleId) return;
    if (lookTimer.current) clearTimeout(lookTimer.current);
    lookTimer.current = setTimeout(() => {
      void fetch(`/api/admin/modules/${moduleId}/badge`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      }).then((res) => {
        void applyBadgeResponse(res);
      });
    }, 250);
  };

  const uploadBadge = async (file: File) => {
    if (!moduleId) return;
    setBadgeBusy(true);
    try {
      const blob = await resizeBadgeFile(file);
      const form = new FormData();
      form.set('file', new File([blob], 'badge', { type: blob.type || 'image/png' }));
      const res = await fetch(`/api/admin/modules/${moduleId}/badge`, { method: 'POST', body: form });
      await applyBadgeResponse(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload the badge');
    } finally {
      setBadgeBusy(false);
    }
  };

  const lessonCount = module?.lessons.length ?? 0;

  return (
    <Modal isOpen={isOpen} onClose={close} title={editing ? 'Edit module' : 'New module'} size="xl">
      <div className="flex min-h-[32rem] flex-col gap-6">
        {error ? <p className="text-sm text-red-600">{error}</p> : null}

        <div className="grid min-h-0 flex-1 items-stretch gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="flex h-full min-h-0 min-w-0 flex-col">
            {step === 'details' ? (
              <div className="grid h-full min-h-0 grid-cols-1 content-start gap-4 sm:grid-cols-2 sm:grid-rows-[auto_minmax(8rem,1fr)_auto]">
                <Field label="Title" required>
                  <input
                    className={inputClass}
                    value={title}
                    onChange={(event) => {
                      setTitle(event.target.value);
                      if (!slugTouched) setSlug(slugify(event.target.value));
                    }}
                  />
                </Field>
                <Field label="Slug" hint="Used in the link. Lowercase words separated by hyphens.">
                  <input
                    className={inputClass}
                    value={slug}
                    onChange={(event) => {
                      setSlugTouched(true);
                      setSlug(event.target.value);
                    }}
                  />
                </Field>
                <Field label="Description" className="flex min-h-0 flex-1 flex-col sm:col-span-2">
                  <textarea
                    className={`${inputClass} min-h-32 flex-1 resize-none`}
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                  />
                </Field>
                <label className="flex items-center gap-2 text-sm sm:col-span-2">
                  <input type="checkbox" checked={isActive} onChange={(event) => setIsActive(event.target.checked)} />
                  Visible to users
                </label>
              </div>
            ) : null}

            {step === 'badge' ? (
              <div className="flex min-h-0 flex-col gap-4">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm font-medium">Achievement badge</h3>
                  <BadgeInfo />
                </div>
                <BadgeStudio
                  title={title}
                  badge={badge}
                  uploading={badgeBusy}
                  onChange={saveBadgeLook}
                  onUpload={(file) => void uploadBadge(file)}
                  onClearImage={() => {
                    if (!moduleId || !badge.imageUrl) return;
                    setBadgeBusy(true);
                    void fetch(`/api/admin/modules/${moduleId}/badge`, { method: 'DELETE' }).then((res) => {
                      setBadgeBusy(false);
                      void applyBadgeResponse(res);
                    });
                  }}
                />
              </div>
            ) : null}

            {step === 'chapters' && moduleId ? (
              <div className="flex h-full min-h-0 flex-col gap-5">
                <div>
                  <h3 className="text-sm font-medium">Chapters</h3>
                  <p className="mt-1 text-sm text-muted">Lessons inside this module, opened in order.</p>
                </div>
                <ChapterMakeTiles moduleId={moduleId} className="min-h-0 flex-1" />
                <p className="text-sm text-muted">You can add them later too.</p>
              </div>
            ) : null}
          </div>
          <ModulePreview
            scope="editor"
            title={title}
            description={description}
            slug={slug}
            visible={isActive}
            lessonCount={lessonCount}
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          {step === 'details' ? (
            <button type="button" className={secondaryButtonClass} onClick={close}>
              Cancel
            </button>
          ) : (
            <button
              type="button"
              className={secondaryButtonClass}
              onClick={() => setStep(step === 'chapters' ? 'badge' : 'details')}
            >
              Back
            </button>
          )}
          {step === 'details' ? (
            <button
              type="button"
              className={primaryButtonClass}
              disabled={saving || !title.trim()}
              onClick={() => void saveDetails()}
            >
              {saving ? 'Saving…' : 'Continue'}
            </button>
          ) : null}
          {step === 'badge' ? (
            <button type="button" className={primaryButtonClass} onClick={() => setStep('chapters')}>
              Continue
            </button>
          ) : null}
          {step === 'chapters' && moduleId ? (
            <button type="button" className={primaryButtonClass} onClick={() => finish(moduleId)}>
              {editing ? 'Done' : 'Open module'}
            </button>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
