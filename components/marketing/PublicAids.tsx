const FRAME = 'block size-full text-foreground';

const FLOWER_RADIUS = 28;
const FLOWER_CENTER = 120;
const FLOWER_STEP = 0.8660254;

/** Nineteen overlapping circles: the flower of life. */
const FLOWER_OF_LIFE = [
  [0, 0],
  [1, 0],
  [0.5, FLOWER_STEP],
  [-0.5, FLOWER_STEP],
  [-1, 0],
  [-0.5, -FLOWER_STEP],
  [0.5, -FLOWER_STEP],
  [2, 0],
  [1.5, FLOWER_STEP],
  [1, FLOWER_STEP * 2],
  [0, FLOWER_STEP * 2],
  [-1, FLOWER_STEP * 2],
  [-1.5, FLOWER_STEP],
  [-2, 0],
  [-1.5, -FLOWER_STEP],
  [-1, -FLOWER_STEP * 2],
  [0, -FLOWER_STEP * 2],
  [1, -FLOWER_STEP * 2],
  [1.5, -FLOWER_STEP],
] as const;

const FLOWER_FILLS = [
  'var(--aid-mint)',
  'var(--aid-sky)',
  'var(--aid-lavender)',
  'var(--aid-sky)',
  'var(--aid-lavender)',
  'var(--aid-sky)',
  'var(--aid-lavender)',
  'var(--aid-peach)',
  'var(--aid-rose)',
  'var(--aid-sun)',
  'var(--aid-pink)',
  'var(--aid-peach)',
  'var(--aid-rose)',
  'var(--aid-sun)',
  'var(--aid-pink)',
  'var(--aid-peach)',
  'var(--aid-rose)',
  'var(--aid-sun)',
  'var(--aid-pink)',
] as const;

function flowerDrawDelay(index: number) {
  if (index === 0) return 0;
  if (index < 7) return 0.22 + (index - 1) * 0.08;
  return 0.78 + (index - 7) * 0.07;
}

export function FlowerOfLifeAid({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 240" className={`${FRAME} flower-of-life ${className ?? ''}`} aria-hidden>
      {FLOWER_OF_LIFE.map(([x, y], index) => (
        <circle
          key={`${x}-${y}`}
          className="flower-of-life__ring"
          style={{ animationDelay: `${flowerDrawDelay(index)}s`, fill: FLOWER_FILLS[index] }}
          cx={FLOWER_CENTER + x * FLOWER_RADIUS}
          cy={FLOWER_CENTER + y * FLOWER_RADIUS}
          r={FLOWER_RADIUS}
        />
      ))}
    </svg>
  );
}

export function FaqAid({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 160" className={`${FRAME} ${className ?? ''}`} aria-hidden>
      <path
        d="M28 30h72a20 20 0 0 1 20 20v28a20 20 0 0 1-20 20H48l-22 16 6-16H28a20 20 0 0 1-20-20V50a20 20 0 0 1 20-20z"
        fill="var(--aid-sky)"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <circle cx="50" cy="64" r="5" fill="currentColor" />
      <circle cx="66" cy="64" r="5" fill="currentColor" />
      <circle cx="82" cy="64" r="5" fill="currentColor" />
      <path
        d="M60 62h72a20 20 0 0 1 20 20v28a20 20 0 0 1-20 20h-28l6 16-22-16H60a20 20 0 0 1-20-20V82a20 20 0 0 1 20-20z"
        fill="var(--aid-mint)"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M96 80v16" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
      <circle cx="96" cy="108" r="3.5" fill="currentColor" />
    </svg>
  );
}

export function TestimonyAid({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 160" className={`${FRAME} ${className ?? ''}`} aria-hidden>
      <path
        d="M28 34h72a20 20 0 0 1 20 20v28a20 20 0 0 1-20 20H48l-22 16 6-16H28a20 20 0 0 1-20-20V54a20 20 0 0 1 20-20z"
        fill="var(--aid-peach)"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M60 62h72a20 20 0 0 1 20 20v28a20 20 0 0 1-20 20h-28l6 16-22-16H60a20 20 0 0 1-20-20V82a20 20 0 0 1 20-20z"
        fill="var(--aid-paper)"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M90 80c0 0 10-4 12 8-6 2-8 6-8 10h-10c1-8 2-14 6-18zM110 80c0 0 10-4 12 8-6 2-8 6-8 10h-10c1-8 2-14 6-18z"
        fill="currentColor"
        opacity="0.45"
      />
    </svg>
  );
}
