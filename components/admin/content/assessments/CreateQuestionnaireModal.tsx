'use client';

import { useEffect, useState } from 'react';
import Modal from '@/components/ui/Modal';
import { SLUG_PATTERN } from '@/lib/assessments';
import { Field, inputClass, primaryButtonClass, secondaryButtonClass } from './fields';
import { emptyDraft, optionalText, slugify } from './wizard';

const DRAFT_KEY = 'qhrt-assessment-draft:new';

export function CreateQuestionnaireModal({
  isOpen,
  displayOrder,
  onClose,
  onCreated,
}: {
  isOpen: boolean;
  displayOrder: number;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTitle('');
    setSlug('');
    setSlugTouched(false);
    setDescription('');
    setError(null);
  }, [isOpen]);

  const close = () => {
    setError(null);
    onClose();
  };

  const continueNext = () => {
    const nextTitle = title.trim();
    const nextSlug = slug.trim();
    if (!nextTitle) {
      setError('Add a title before continuing.');
      return;
    }
    if (!SLUG_PATTERN.test(nextSlug)) {
      setError('Use lowercase letters, numbers, and single dashes for the slug.');
      return;
    }
    const draft = {
      ...emptyDraft(displayOrder),
      title: nextTitle,
      slug: nextSlug,
      description: optionalText(description),
    };
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    onCreated();
  };

  return (
    <Modal isOpen={isOpen} onClose={close} title="New questionnaire" size="lg">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted">Name it, then add the questions.</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Title" required>
            <input
              type="text"
              value={title}
              onChange={(event) => {
                const next = event.target.value;
                setTitle(next);
                if (!slugTouched) setSlug(slugify(next));
                setError(null);
              }}
              className={inputClass}
              placeholder="Sleep check-in"
            />
          </Field>
          <Field label="URL slug" required hint="Lowercase words separated by hyphens.">
            <input
              type="text"
              value={slug}
              onChange={(event) => {
                setSlugTouched(true);
                setSlug(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'));
                setError(null);
              }}
              className={`${inputClass} font-mono`}
            />
          </Field>
          <Field label="Short description" className="sm:col-span-2">
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={3}
              className={inputClass}
              placeholder="A few lines people see before they start"
            />
          </Field>
        </div>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <button type="button" className={secondaryButtonClass} onClick={close}>
            Cancel
          </button>
          <button type="button" className={primaryButtonClass} onClick={continueNext}>
            Continue
          </button>
        </div>
      </div>
    </Modal>
  );
}
