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