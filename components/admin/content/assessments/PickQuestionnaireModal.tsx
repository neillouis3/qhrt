'use client';

import { useEffect, useMemo, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, Search01Icon } from '@hugeicons/core-free-icons';
import Modal from '@/components/ui/Modal';
import CoverWash from '@/components/ui/CoverWash';
import type { AssessmentDefinition } from '@/lib/assessments';
import { secondaryButtonClass } from './fields';

export function questionnaireCountLabel(item: AssessmentDefinition): string {
  const n = item.questions.length;
  const count = n === 1 ? '1 question' : `${n} questions`;
  return item.is_active ? count : `${count} · Draft`;
}

export function QuestionnaireThumb({ item }: { item: AssessmentDefinition }) {
  return (
    <span className="relative size-11 shrink-0 overflow-hidden rounded-lg">
      {item.cover_image ? (
        <img src={item.cover_image} alt="" className="size-full object-cover" />
      ) : (
        <CoverWash seed={item.slug} fill />
      )}
    </span>
  );
}

export function PickQuestionnaireModal({
  isOpen,
  questionnaires,
  onClose,
  onPick,
  onNew,
}: {
  isOpen: boolean;
  questionnaires: AssessmentDefinition[];
  onClose: () => void;
  onPick: (id: string) => void;
  onNew: () => void;
}) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isOpen) setQuery('');
  }, [isOpen]);

  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return questionnaires;
    return questionnaires.filter(
      (item) =>
        item.title.toLowerCase().includes(term) ||
        item.slug.toLowerCase().includes(term) ||
        (item.description ?? '').toLowerCase().includes(term)
    );
  }, [questionnaires, query]);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Choose a questionnaire" size="md">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted">Pick a questionnaire, or make a new one.</p>
        <label className="flex h-10 items-center gap-2 rounded-xl bg-default/40 px-3">
          <HugeiconsIcon icon={Search01Icon} size={16} strokeWidth={1.75} className="shrink-0 text-muted" />
          <span className="sr-only">Search questionnaires</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search questionnaires"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
          />
        </label>
        <div className="max-h-80 overflow-y-auto">
          {rows.length === 0 ? (
            <p className="px-2 py-8 text-center text-sm text-muted">
              {query.trim() ? 'No questionnaires match that search.' : 'No questionnaires yet.'}
            </p>
          ) : (
            <div className="flex flex-col">
              {rows.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-default/40"
                  onClick={() => onPick(item.id)}
                >
                  <QuestionnaireThumb item={item} />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-sm ${item.is_active ? '' : 'text-muted'}`}>
                      {item.title}
                    </span>
                    <span className="block truncate text-xs text-muted">{questionnaireCountLabel(item)}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          type="button"
          className={`${secondaryButtonClass} inline-flex items-center justify-center gap-2`}
          onClick={onNew}
        >
          <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={1.75} />
          New questionnaire
        </button>
      </div>
    </Modal>
  );
}
