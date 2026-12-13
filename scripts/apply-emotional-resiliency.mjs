/**
 * Adds Module 3, Emotional Resiliency Education: six education chapters, no questions.
 */
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function loadEnv(file) {
  const text = readFileSync(join(root, file), 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

function fetchWithoutOpaqueBearer(apiKey) {
  return async (input, init) => {
    const headers = new Headers(init?.headers);
    if (
      (apiKey.startsWith('sb_publishable_') || apiKey.startsWith('sb_secret_')) &&
      headers.get('Authorization') === `Bearer ${apiKey}`
    ) {
      headers.delete('Authorization');
    }
    return fetch(input, { ...init, headers });
  };
}

function slide(key, section, title, paragraphs, points = []) {
  return { key, section, title, paragraphs, points, voiceover: '' };
}

const MODULE_ID = 'b0000000-0000-4000-8000-000000000005';

const chapters = [
  {
    id: 'b0000000-0000-4000-8000-000000000051',
    position: 1,
    title: 'Mindset & Emotional Resiliency Education',
    description: 'Introduction & Program Overview',
    steps: [
      slide(
        'welcome',
        'Introduction',
        'Mindset & Emotional Resiliency Education',
        [
          'Introduction and program overview.',
          'This chapter looks at how everyday thinking, personal perspectives, and lifestyle choices shape the way a day feels.',
        ]
      ),
      slide(
        'what-it-is',
        'Introduction',
        'What this module is',
        ['A self-paced look at ordinary days: how you think, what you notice, and what you choose to try.'],
        ['Education and noticing', 'Six short chapters', 'You set the pace']
      ),
      slide(
        'what-it-is-not',
        'Introduction',
        'What this module is not',
        ['The program does not diagnose, treat, or score how resilient you are. Nothing here has to be finished in one sitting.'],
        ['Not a diagnosis', 'Not a test', 'Not a replacement for personal or professional support']
      ),
      slide(
        'chapters',
        'The path',
        'The six chapters',
        ['Each chapter stays with one part of everyday resiliency. You can leave and come back.'],
        [
          'Welcome',
          'Everyday stress',
          'Present-moment awareness',
          'Perspective and personal choice',
          'Building everyday resiliency',
        ]
      ),
      slide(
        'pace',
        'The path',
        'How to move through it',
        ['One screen at a time. Skip what does not fit today, and return when you have more room.'],
        ['Pause whenever you need to', 'Write a line in the diary if you want a record', 'There is no score for finishing quickly']
      ),
    ],
  },
  {
    id: 'b0000000-0000-4000-8000-000000000052',
    position: 2,
    title: 'Welcome to Mindset & Emotional Resiliency Education',
    description: 'Exploring how we think, respond, adapt, and grow through everyday experiences.',
    steps: [
      slide(
        'welcome',
        'Welcome',
        'Welcome',
        ['This chapter is an opening. It names four ordinary parts of a day: how you think, respond, adapt, and grow.']
      ),
      slide(
        'think',
        'Welcome',
        'How we think',
        ['Thoughts arrive on their own. A first interpretation is not the only one available, and it does not have to run the rest of the day.']
      ),
      slide(
        'respond',
        'Welcome',
        'How we respond',
        ['A response can be a pause, a sentence, a walk, or doing nothing yet. Noticing the response is enough to begin.']
      ),
      slide(
        'adapt',
        'Welcome',
        'How we adapt',
        ['Adapting is not pretending a day was easy. It is making a small adjustment that fits what is actually here.']
      ),
      slide(
        'grow',
        'Welcome',
        'How we grow',
        ['Growth here is ordinary. A habit you keep, a perspective you try, or a strength you notice you already use.']
      ),
    ],
  },
  {
    id: 'b0000000-0000-4000-8000-000000000053',
    position: 3,
    title: 'Understanding Everyday Stress',
    description: 'Recognizing Daily Pressures and Exploring Supportive Lifestyle Choices',
    steps: [
      slide(
        'welcome',
        'Everyday stress',
        'Understanding everyday stress',
        ['Everyday stress is the pressure of ordinary life: time, people, work, news, and the body trying to keep up.']
      ),
      slide(
        'recognize',
        'Everyday stress',
        'Recognizing daily pressures',
        ['Pressure often shows up before it has a name. A tight jaw, a short reply, a skipped meal, or a mind that will not settle.'],
        ['Name one pressure that repeats', 'Notice where it shows up in the body', 'You do not have to solve it in this chapter']
      ),
      slide(
        'choices',
        'Everyday stress',
        'Supportive lifestyle choices',
        ['A supportive choice is small and repeatable. It sits beside the day. It does not have to fix the day.'],
        ['Sleep and a real pause', 'Movement that fits your energy', 'People you can be ordinary with', 'One thing you can put down']
      ),
      slide(
        'enough',
        'Everyday stress',
        'Noticing is enough',
        ['If the day is already full, stop here. You can return to a choice when there is room for it.']
      ),
    ],
  },
  {
    id: 'b0000000-0000-4000-8000-000000000054',
    position: 4,
    title: 'Present-Moment Awareness & Everyday Attention',
    description: 'Exploring Attention, Breathing, and Sensory Awareness',
    steps: [
      slide(
        'welcome',
        'Awareness',
        'Present-moment awareness',
        ['Attention is already at work. This chapter is about noticing where it goes, not forcing it to stay still.']
      ),
      slide(
        'attention',
        'Awareness',
        'Everyday attention',
        ['Attention moves. It can rest on a task, a worry, a conversation, or the next thing on a list. Noticing the move is the practice.']
      ),
      slide(
        'breathing',
        'Awareness',
        'Breathing',
        ['Breath is available without a special setting. A slightly longer exhale is enough. Stop if it feels like too much.'],
        ['Let the breath be ordinary', 'Inhale, then a longer exhale', 'You can return to what you were doing']
      ),
      slide(
        'senses',
        'Awareness',
        'Sensory awareness',
        ['The senses bring attention back to the room you are actually in.'],
        ['Something you can see', 'Something you can hear', 'Something the body is touching']
      ),
    ],
  },
  {
    id: 'b0000000-0000-4000-8000-000000000055',
    position: 5,
    title: 'Perspective & Personal Choice',
    description: 'Considering different viewpoints and everyday choices',
    steps: [
      slide(
        'welcome',
        'Perspective',
        'Perspective and personal choice',
        ['A first reading of a moment is one reading. This chapter looks at other viewpoints, and at the choices that stay yours.']
      ),
      slide(
        'viewpoints',
        'Perspective',
        'More than one viewpoint',
        ['The same moment can be read as a threat, a disappointment, a fact, or something still unfinished. None of those readings has to be the last one.']
      ),
      slide(
        'choice',
        'Perspective',
        'Everyday choices',
        ['A choice can be small: what you say next, what you postpone, what you keep, what you let be unfinished today.']
      ),
      slide(
        'yours',
        'Perspective',
        'The choice stays yours',
        ['Nothing in this module assigns you a response. You can try a viewpoint, keep your own, or leave it for another day.']
      ),
    ],
  },
  {
    id: 'b0000000-0000-4000-8000-000000000056',
    position: 6,
    title: 'Building Everyday Resiliency',
    description: 'Exploring personal strengths, everyday habits, and adaptability',
    steps: [
      slide(
        'welcome',
        'Resiliency',
        'Building everyday resiliency',
        ['Resiliency here is not toughness. It is what you already use to get through an ordinary hard day, and what you might repeat.']
      ),
      slide(
        'strengths',
        'Resiliency',
        'Personal strengths',
        ['A strength can be quiet: asking for a minute, finishing one thing, telling the truth about how a day went, or resting without earning it.']
      ),
      slide(
        'habits',
        'Resiliency',
        'Everyday habits',
        ['A habit helps when it is small enough to survive a full day.'],
        ['One pause you can actually take', 'One person or place that steadies you', 'One thing you do before the day gets loud']
      ),
      slide(
        'adapt',
        'Resiliency',
        'Adaptability',
        ['Plans change. Adapting is choosing the next workable step, not the perfect one. You can carry one habit forward and leave the rest.']
      ),
    ],
  },
];

loadEnv('.env.local');
const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.SUPABASE_SECRET_KEY?.trim();
if (!url || !key) {
  console.error('Missing Supabase URL or secret key');
  process.exit(1);
}

const supabase = createClient(url, key, {
  global: { fetch: fetchWithoutOpaqueBearer(key) },
  auth: { autoRefreshToken: false, persistSession: false },
});

const now = new Date().toISOString();

const moduleSave = await supabase.from('learning_modules').upsert(
  {
    id: MODULE_ID,
    slug: 'emotional-resiliency',
    title: 'Emotional Resiliency Education',
    description: 'Everyday thinking, attention, and the habits that shape how a day feels.',
    display_order: 5,
    is_active: true,
    updated_at: now,
  },
  { onConflict: 'id' }
);
if (moduleSave.error) {
  console.error('Could not save the module:', moduleSave.error.message);
  process.exit(1);
}

for (const chapter of chapters) {
  const row = {
    id: chapter.id,
    module_id: MODULE_ID,
    position: chapter.position,
    title: chapter.title,
    description: chapter.description,
    steps: chapter.steps,
    assessment_id: null,
    is_active: true,
    updated_at: now,
  };
  let result = await supabase.from('module_lessons').upsert({ ...row, kind: 'presentation' }, { onConflict: 'id' });
  if (result.error) {
    result = await supabase.from('module_lessons').upsert({ ...row, kind: 'guide' }, { onConflict: 'id' });
  }
  if (result.error) {
    console.error(`Could not save ${chapter.title}:`, result.error.message);
    process.exit(1);
  }
}

const saved = await supabase
  .from('module_lessons')
  .select('position, title, kind')
  .eq('module_id', MODULE_ID)
  .order('position');
if (saved.error) {
  console.error('Saved, but could not read the chapters back:', saved.error.message);
  process.exit(1);
}

console.log('Emotional Resiliency Education');
for (const lesson of saved.data ?? []) {
  console.log(`${lesson.position}. ${lesson.title} (${lesson.kind})`);
}
