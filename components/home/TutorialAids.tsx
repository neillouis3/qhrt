import {
  BlockGameIcon,
  CheckListIcon,
  Note04Icon,
  PuzzleIcon,
} from '@hugeicons/core-free-icons';
import type { TutorialStepId } from '@/lib/home';

type IconPath = readonly [string, { readonly d: string; readonly key: string; readonly strokeLinecap?: string; readonly strokeLinejoin?: string }];

const ICONS: Record<TutorialStepId, readonly IconPath[]> = {
  'starting-out': BlockGameIcon as unknown as readonly IconPath[],
  onboarding: PuzzleIcon as unknown as readonly IconPath[],
  assessment: CheckListIcon as unknown as readonly IconPath[],
  diary: Note04Icon as unknown as readonly IconPath[],
};

const TONE = { stroke: 'oklch(0.22 0 0)', fill: 'oklch(0.72 0 0)' };

export function TutorialAid({ id }: { id: TutorialStepId }) {
  const tone = TONE;

  return (
    <svg viewBox="0 0 24 24" className="size-12" fill="none" aria-hidden>
      {ICONS[id].map(([, attrs]) => {
        const closed = /z/i.test(attrs.d);
        const curved = attrs.d.includes('C');
        const outline = closed && !curved;
        return (
          <path
            key={attrs.key}
            d={attrs.d}
            stroke={outline || !curved ? tone.stroke : tone.fill}
            strokeWidth={1.5}
            strokeLinecap={attrs.strokeLinecap as 'round' | undefined}
            strokeLinejoin={attrs.strokeLinejoin as 'round' | undefined}
            fill={closed ? tone.fill : 'none'}
            fillOpacity={closed ? (outline ? 0.22 : 0.55) : undefined}
          />
        );
      })}
    </svg>
  );
}
