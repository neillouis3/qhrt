export const THROUGH_QHRT = [
  'learn about personal patterns and perspectives;',
  'notice what stands out to you;',
  'explore different ways of looking at everyday experiences;',
  'choose ideas or approaches you would like to try;',
  'experiment with those choices in daily life;',
  'record what you notice along the way.',
] as const;

export const QHRT_STEPS = [
  { verb: 'Learn', text: 'Learn about personal patterns and perspectives.' },
  { verb: 'Notice', text: 'Notice what stands out to you.' },
  { verb: 'Explore', text: 'Explore different ways of looking at everyday experiences.' },
  { verb: 'Choose', text: 'Choose ideas or approaches you would like to try.' },
  { verb: 'Experiment', text: 'Experiment with those choices in daily life.' },
  { verb: 'Record', text: 'Record what you notice along the way.' },
] as const;

export const READY_TO_EXPLORE = {
  title: 'Ready to Explore QHRT?',
  body: 'Create an account to access the QHRT educational wellness modules and begin exploring at your own pace.',
  cta: 'Create My Account',
} as const;

export const PUBLIC_REVIEW = {
  title: 'Is Self-Directed QHRT Right for Me?',
  href: '/right-for-me',
} as const;

export type OutlineChapter = {
  chapter: number;
  title: string;
  kicker?: string;
  summary?: string;
};

export type OutlineModule = {
  module: number;
  title: string;
  href: string;
  chapters: OutlineChapter[];
};

export const OUTLINE_MODULES: OutlineModule[] = [
  {
    module: 1,
    title: 'Sleep',
    href: '/modules/sleep',
    chapters: [
      {
        chapter: 1,
        title: 'Sleep Better, Live Better',
        summary: 'Why sleep matters and practical steps to restore it',
      },
      {
        chapter: 2,
        title: 'Sleep, Daily Functioning & Quality of Life',
        kicker: 'A QHRT Self-Directed Learning Experience',
        summary:
          'Learn about your sleep patterns, explore personal choices and build a nighttime routine that supports the quality of life you want to create.',
      },
      {
        chapter: 3,
        title: 'Guided QHRT Reflection',
      },
    ],
  },
  {
    module: 2,
    title: 'Life Transitions',
    href: '/modules/life-transitions',
    chapters: [
      {
        chapter: 1,
        title: 'Life Transitions & Continuity',
        summary: 'Exploring Your Experience and What You Want to Carry Forward',
      },
      {
        chapter: 2,
        title: 'Life Transitions & Continuity',
        summary: 'Understanding Change, Loss, and What We Carry Forward',
      },
      {
        chapter: 3,
        title: 'Guided QHRT Reflection',
      },
    ],
  },
  {
    module: 3,
    title: 'Emotional Resiliency Education',
    href: '/modules/emotional-resiliency',
    chapters: [
      {
        chapter: 1,
        title: 'Mindset & Emotional Resiliency Education',
        kicker: 'Introduction & Program Overview',
        summary:
          'Discover how everyday thinking patterns, personal perspectives, and lifestyle choices contribute to how we experience and navigate daily life.',
      },
      {
        chapter: 2,
        title: 'Welcome to Mindset & Emotional Resiliency Education',
        summary: 'Exploring how we think, respond, adapt, and grow through everyday experiences.',
      },
      {
        chapter: 3,
        title: 'Understanding Everyday Stress',
        summary: 'Recognizing Daily Pressures and Exploring Supportive Lifestyle Choices',
      },
      {
        chapter: 4,
        title: 'Present-Moment Awareness & Everyday Attention',
        summary: 'Exploring Attention, Breathing, and Sensory Awareness',
      },
      {
        chapter: 5,
        title: 'Perspective & Personal Choice',
        summary: 'Considering different viewpoints and everyday choices',
      },
      {
        chapter: 6,
        title: 'Building Everyday Resiliency',
        summary: 'Exploring personal strengths, everyday habits, and adaptability',
      },
    ],
  },
];
