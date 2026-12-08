'use client';

import Link from 'next/link';
import { newQuestionnairePath } from '../assessments/wizard';
import { PlusIcon } from '../assessments/fields';

const TYPES = [
  { type: 'guide', label: 'Practice' },
  { type: 'assessment', label: 'Questionnaire' },
  { type: 'presentation', label: 'Presentation' },
] as const;

export function ChapterMakeTiles({
  moduleId,
  className = '',
}: {
  moduleId: string;
  className?: string;
}) {
  return (
    <div className={`grid min-h-0 grid-cols-3 gap-3 ${className}`}>
      {TYPES.map((item) => (
        <Link
          key={item.type}
          href={
            item.type === 'assessment'
              ? newQuestionnairePath(moduleId)
              : `/content/modules/${moduleId}/lessons/new?type=${item.type}`
          }
          className="flex h-full min-h-36 flex-col justify-between rounded-2xl bg-default/40 p-5 text-sm font-medium text-foreground hover:bg-default/55"
        >
          <PlusIcon />
          <span>{item.label}</span>
        </Link>
      ))}
    </div>
  );
}
