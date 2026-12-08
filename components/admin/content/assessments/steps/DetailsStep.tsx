'use client';

import { useEffect, useRef, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon } from '@hugeicons/core-free-icons';
import { resizeAvatarFile } from '@/lib/resizeAvatar';
import { Field, inputClass, smallButtonClass } from '../fields';
import { AssessmentWizardFrame, useAssessmentDraft } from '../AssessmentDraftProvider';
import { detailsReady, isBlankQuestion, optionalText, slugify } from '../wizard';

function readDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Could not read that image.'));
    reader.readAsDataURL(blob);
  });
}

export function DetailsStep() {
  const { draft, set, setDraft, clearQuestionErrors } = useAssessmentDraft();
  const [slugTouched, setSlugTouched] = useState(false);
  const [coverBusy, setCoverBusy] = useState(false);
  const [coverError, setCoverError] = useState('');
  const coverInput = useRef<HTMLInputElement>(null);

  const uploadCover = async (file: File | undefined) => {
    if (!file) return;
    setCoverBusy(true);
    setCoverError('');
    try {
      const blob = await resizeAvatarFile(file);
      const url = await readDataUrl(blob);
      if (!url) throw new Error('Could not read that image.');
      set({ cover_image: url });
    } catch (err) {
      setCoverError(err instanceof Error ? err.message : 'Could not use that image.');
    } finally {
      setCoverBusy(false);
    }
  };

  useEffect(() => {
    if (draft.id) setSlugTouched(true);
  }, [draft.id]);

  useEffect(() => {
    if (!draft.questions.some(isBlankQuestion)) return;
    setDraft((current) => ({
      ...current,
      questions: current.questions.filter((question) => !isBlankQuestion(question)),
    }));
    clearQuestionErrors();
  }, [clearQuestionErrors, draft.questions, setDraft]);

  return (
    <AssessmentWizardFrame onContinue={() => detailsReady(draft)}>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Title" required>
            <input
              type="text"
              value={draft.title}
              onChange={(event) =>
                set({
                  title: event.target.value,
                  ...(slugTouched ? {} : { slug: slugify(event.target.value) }),
                })
              }
              className={inputClass}
            />
          </Field>
          <Field label="Short description">
            <input
              type="text"
              value={draft.description ?? ''}
              onChange={(event) => set({ description: optionalText(event.target.value) })}
              className={inputClass}
            />
          </Field>
          <Field label="Instructions" className="sm:col-span-2">
            <textarea
              value={draft.instructions ?? ''}
              onChange={(event) => set({ instructions: optionalText(event.target.value) })}
              rows={3}
              className={`${inputClass} resize-none`}
            />
          </Field>
          <Field label="Slug" required className="sm:col-span-2">
            <input
              type="text"
              value={draft.slug}
              onChange={(event) => {
                setSlugTouched(true);
                set({ slug: event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') });
              }}
              className={inputClass}
            />
          </Field>
          <Field label="Disclaimer" className="sm:col-span-2">
            <textarea
              value={draft.disclaimer ?? ''}
              onChange={(event) => set({ disclaimer: optionalText(event.target.value) })}
              rows={3}
              className={`${inputClass} resize-none`}
            />
          </Field>
          <div className="flex flex-wrap items-end gap-6 sm:col-span-2">
            <Field label="Display order" className="w-28">
              <input
                type="number"
                value={draft.display_order}
                onChange={(event) => set({ display_order: Number(event.target.value) || 0 })}
                className={inputClass}
              />
            </Field>
            <label className="flex h-9 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={draft.is_active}
                onChange={(event) => set({ is_active: event.target.checked })}
              />
              Visible to users
            </label>
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-sm font-medium">Cover image</span>
          <button
            type="button"
            aria-label={draft.cover_image ? 'Change cover image' : 'Upload cover image'}
            disabled={coverBusy}
            onClick={() => coverInput.current?.click()}
            className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-2xl bg-default/40 disabled:opacity-50"
          >
            {draft.cover_image ? (
              <img src={draft.cover_image} alt="" className="size-full object-cover" />
            ) : (
              <HugeiconsIcon icon={Add01Icon} size={22} strokeWidth={1.75} className="text-muted" />
            )}
          </button>
          <input
            ref={coverInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(event) => {
              void uploadCover(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
          {draft.cover_image ? (
            <button
              type="button"
              className={`${smallButtonClass} mt-3`}
              disabled={coverBusy}
              onClick={() => {
                setCoverError('');
                set({ cover_image: null });
              }}
            >
              Remove
            </button>
          ) : null}
          {coverError ? <p className="mt-2 text-xs text-red-600">{coverError}</p> : null}
        </div>
      </div>
    </AssessmentWizardFrame>
  );
}
