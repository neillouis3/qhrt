'use client';

import { useEffect, useMemo, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, Search01Icon } from '@hugeicons/core-free-icons';
import Modal from '@/components/ui/Modal';
import CoverWash from '@/components/ui/CoverWash';
import type { LearningModule } from '@/lib/modules';
import { secondaryButtonClass } from '../assessments/fields';

export function PickModuleModal({
  isOpen,
  modules,
  onClose,
  onPick,
  onNew,
}: {
  isOpen: boolean;
  modules: LearningModule[];
  onClose: () => void;
  onPick: (moduleId: string) => void;
  onNew: () => void;
}) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isOpen) setQuery('');
  }, [isOpen]);

  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return modules;
    return modules.filter((module) => module.title.toLowerCase().includes(term));
  }, [modules, query]);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Choose a module" size="md">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted">Pick a module, or make a new one.</p>
        <label className="flex h-10 items-center gap-2 rounded-xl bg-default/40 px-3">
          <HugeiconsIcon icon={Search01Icon} size={16} strokeWidth={1.75} className="shrink-0 text-muted" />
          <span className="sr-only">Search modules</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search modules"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
          />
        </label>
        <div className="max-h-80 overflow-y-auto">
          {rows.length === 0 ? (
            <p className="px-2 py-8 text-center text-sm text-muted">
              {query.trim() ? 'No modules match that search.' : 'No modules yet.'}
            </p>
          ) : (
            <div className="flex flex-col">
              {rows.map((module) => {
                const chapters = module.lessons.length;
                const detail =
                  chapters === 0
                    ? 'No chapters yet'
                    : chapters === 1
                      ? '1 chapter'
                      : `${chapters} chapters`;
                return (
                  <button
                    key={module.id}
                    type="button"
                    className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-default/40"
                    onClick={() => onPick(module.id)}
                  >
                    <span className="relative size-11 shrink-0 overflow-hidden rounded-lg">
                      <CoverWash seed={module.slug} fill />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-sm ${module.isActive ? '' : 'text-muted'}`}>
                        {module.title}
                      </span>
                      <span className="block truncate text-xs text-muted">
                        {detail}
                        {module.isActive ? '' : ' · Draft'}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <button
          type="button"
          className={`${secondaryButtonClass} inline-flex items-center justify-center gap-2`}
          onClick={onNew}
        >
          <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={1.75} />
          New module
        </button>
      </div>
    </Modal>
  );
}
