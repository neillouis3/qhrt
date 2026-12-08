'use client';

import { HugeiconsIcon } from '@hugeicons/react';
import { GridViewIcon, Menu01Icon } from '@hugeicons/core-free-icons';

export type ViewMode = 'cards' | 'list';

export default function ViewSwitch({
  value,
  onChange,
  label = 'Display',
}: {
  value: ViewMode;
  onChange: (value: ViewMode) => void;
  label?: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex rounded-full bg-default/40 p-0.5">
      {(
        [
          { id: 'cards', label: 'Cards', icon: GridViewIcon },
          { id: 'list', label: 'List', icon: Menu01Icon },
        ] as const
      ).map((option) => {
        const selected = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={selected}
            aria-label={option.label}
            title={option.label}
            onClick={() => onChange(option.id)}
            className={`flex size-8 items-center justify-center rounded-full transition-colors ${
              selected ? 'bg-foreground text-background' : 'text-muted hover:text-foreground'
            }`}
          >
            <HugeiconsIcon icon={option.icon} size={16} strokeWidth={1.5} />
          </button>
        );
      })}
    </div>
  );
}
