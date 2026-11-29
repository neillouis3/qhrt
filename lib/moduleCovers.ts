import { practiceById, type PracticeId, type PracticeItem } from '@/lib/practices';

export interface ModuleCover {
  src: string;
  width: number;
  height: number;
  /** Flat background colour of the illustration, so the image edge disappears into the panel. */
  background: string;
}

const MODULE_COVERS: Record<string, ModuleCover> = {
  'qhrt-foundation': {
    src: '/images/qhrt-foundation-butterfly.webp',
    width: 766,
    height: 800,
    background: '#efefef',
  },
  sleep: { src: '/images/sleep-sun-moon.webp', width: 1400, height: 600, background: '#efefef' },
  'body-composition': {
    src: '/images/body-composition-clothes.webp',
    width: 1000,
    height: 744,
    background: '#efefef',
  },
  'emotional-resiliency': {
    src: '/images/emotional-resiliency-clouds.webp',
    width: 1000,
    height: 700,
    background: '#efefef',
  },
  'life-transitions': {
    src: '/images/life-transitions-flowers.webp',
    width: 1000,
    height: 700,
    background: '#efefef',
  },
};

export function moduleCover(slug: string): ModuleCover | null {
  return MODULE_COVERS[slug] ?? null;
}

const MODULE_PRACTICES: Record<string, PracticeId[]> = {
  'qhrt-foundation': ['breathe', 'grounding', 'muscles'],
  sleep: ['settle', 'muscles', 'breathe'],
  'body-composition': ['muscles', 'breathe', 'orient'],
  'emotional-resiliency': ['breathe', 'grounding', 'pause'],
  'life-transitions': ['orient', 'grounding', 'pause'],
};

export function modulePractices(slug: string): PracticeItem[] {
  const ids = MODULE_PRACTICES[slug] ?? ['breathe', 'grounding', 'pause'];
  return ids.flatMap((id) => {
    const practice = practiceById(id);
    return practice ? [practice] : [];
  });
}
