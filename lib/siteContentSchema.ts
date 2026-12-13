import { PROGRAM_NAME, PROGRAM_PARAGRAPHS, PROGRAM_SUBTITLE, PROGRAM_TITLE } from '@/lib/program';
import {
  OUTLINE_MODULES,
  PUBLIC_REVIEW,
  QHRT_STEPS,
  READY_TO_EXPLORE,
  THROUGH_QHRT,
} from '@/lib/marketing/programOutline';
import { FAQ_ITEMS } from '@/lib/faq';

/**
 * Editable wording for the public pages. Text only: icons, images, links, layout and the
 * number of entries in a list stay as they are in code. Every field has a default; an admin
 * only stores the fields they change. Cards (packages) and forms are not part of this.
 */

export type ContentItem = { [key: string]: ContentValue };
export type ContentValue = string | string[] | ContentItem[];

type FieldBase = { key: string; label: string; hint?: string };

export type TextField = FieldBase & {
  kind: 'text' | 'longtext';
  default: string;
  /** May be left empty (the element is then hidden). Otherwise empty reverts to the default. */
  optional?: boolean;
  max?: number;
};
/** A fixed-length list of lines. Each line can be reworded, none added or removed. */
export type StringsField = FieldBase & {
  kind: 'strings';
  default: string[];
  itemLabel: string;
  long?: boolean;
};
/**
 * A fixed set of entries (cards, questions, sections). Only the fields listed here can be
 * reworded; anything else on an entry (icon, link target) always comes from the default.
 */
export type ItemsField = FieldBase & {
  kind: 'items';
  default: ContentItem[];
  itemLabel: string;
  /** Which sub-field gives each item its name in the editor. */
  titleKey: string;
  fields: Field[];
};
export type Field = TextField | StringsField | ItemsField;

export type SitePageDef = {
  id: string;
  label: string;
  /** Public path, for the "Open page" link. */
  path: string;
  description: string;
  sections: { title: string; description?: string; fields: Field[] }[];
};

type TextOpts = { hint?: string; optional?: boolean; max?: number };

const text = (key: string, label: string, value: string, o: TextOpts = {}): TextField => ({
  kind: 'text',
  key,
  label,
  default: value,
  ...o,
});
const long = (key: string, label: string, value: string, o: TextOpts = {}): TextField => ({
  kind: 'longtext',
  key,
  label,
  default: value,
  ...o,
});
const strings = (
  key: string,
  label: string,
  value: readonly string[],
  itemLabel: string,
  o: { hint?: string; long?: boolean } = {}
): StringsField => ({ kind: 'strings', key, label, default: [...value], itemLabel, ...o });
const items = (
  key: string,
  label: string,
  value: ContentItem[],
  itemLabel: string,
  titleKey: string,
  fields: Field[],
  o: { hint?: string } = {}
): ItemsField => ({ kind: 'items', key, label, default: value, itemLabel, titleKey, fields, ...o });

const DEFAULT_FEATURES: ContentItem[] = [
  {
    icon: 'book',
    title: 'Start with what matters',
    description: 'Choose a focus that feels relevant now, including sleep and life transitions.',
  },
  {
    icon: 'growth',
    title: 'A guided path',
    description: 'Each lesson brings together clear education, thoughtful prompts, and guided reflection.',
  },
  {
    icon: 'shield',
    title: 'A private space',
    description: 'Your reflections and progress stay connected to your account.',
  },
  {
    icon: 'clock',
    title: 'Move at your pace',
    description: 'Pause, return, or revisit a lesson whenever it fits your life. There is no program clock.',
  },
  {
    icon: 'globe',
    title: 'Made for everyday life',
    description: 'Learn and practice wherever you feel comfortable, without appointments or a commute.',
  },
  {
    icon: 'check',
    title: 'Clear, one-time access',
    description: 'Foundation is included. Add one lesson when you need it, or open the full program.',
  },
];

const DEFAULT_MODULES: ContentItem[] = OUTLINE_MODULES.map((module) => ({
  title: module.title,
  chapters: module.chapters.map((chapter) => ({
    title: chapter.title,
    kicker: chapter.kicker ?? '',
    summary: chapter.summary ?? '',
  })),
}));

const PRIVACY_LINK_SENTENCE = ' The Privacy page has the details.';

const DEFAULT_FAQ: ContentItem[] = FAQ_ITEMS.map((item) =>
  item.id === 'privacy'
    ? {
        question: item.question,
        answer: item.answer.replace(PRIVACY_LINK_SENTENCE, ''),
        linkLabel: 'Read the Privacy page for details.',
        linkHref: '/privacy',
      }
    : { question: item.question, answer: item.answer, linkLabel: '', linkHref: '' }
);

const DEFAULT_TEAM: ContentItem[] = [
  {
    name: 'Jack Ryan',
    role: 'First intern',
    bio: 'The first person to start this project. Neil is succeeding him on the web app.',
  },
  {
    name: 'Neil Louise Castillon',
    role: 'Intern and lead developer',
    bio: 'Succeeding Jack on the product, designing and building the Living with Deliberate Intention web app from here.',
  },
];

const DEFAULT_ACTIVITIES = [
  'guided self-reflection',
  'emotional and archetypal language',
  'noticing thoughts, feelings, and physical sensations',
  'breathing and settling activities',
  'structured wellness statements',
  'reflection prompts',
  'educational activities',
  'observing personal responses',
  'periods of reflection between sessions',
  'opportunities to pause, reset, and continue at your own pace',
];

const DEFAULT_SUPPORTS = [
  'personal awareness',
  'self-understanding',
  'personal growth',
  'well-being',
  'steadiness',
  'confidence',
  'quality of life',
];

const DEFAULT_CONTACT_TOPICS: ContentItem[] = [
  {
    title: 'Your account',
    body: 'Sign in and open Settings to change your name or password, download your data, or delete your account.',
    href: '/login',
    label: 'Sign in',
  },
  {
    title: 'Privacy',
    body: 'Read how we handle the information you save in Living with Deliberate Intention, including preferences, sessions, and journal notes.',
    href: '/privacy',
    label: 'Privacy',
  },
  {
    title: 'Terms',
    body: 'See how you may use the product, including that Living with Deliberate Intention is an educational program — not therapy or emergency care.',
    href: '/terms',
    label: 'Terms',
  },
];

const DEFAULT_TERMS: ContentItem[] = [
  {
    title: 'Using Living with Deliberate Intention',
    body: 'Living with Deliberate Intention is a free, self-paced educational program for use in the United States. You may create an account, pause, and come back when you are ready. You are responsible for keeping your sign-in details private.',
  },
  {
    title: 'Education only',
    body: 'Living with Deliberate Intention is exclusively educational. It provides structured educational modules and resources and is not intended to provide medical, psychological, therapeutic or other healthcare services. It is not therapy, counseling, psychotherapy, psychology, or medical care, and it does not create a clinician–patient relationship. Who may practice those professions is set separately by each state. Living with Deliberate Intention does not provide a service that requires a professional license in any state. We do not diagnose conditions, assess symptom severity for clinical purposes, or create individualized treatment plans. Questionnaires route you to standard educational modules — they are not clinical assessments. For a mental or physical health concern, consult a professional licensed in your state.',
  },
  {
    title: 'Your content',
    body: 'What you write in sessions, preferences, and the journal belongs to you. You give us permission to store it so the product can show it back to you. Do not post anything you do not have the right to share.',
  },
  {
    title: 'Acceptable use',
    body: 'Do not misuse the service, try to access someone else’s account, or disrupt the app. We may suspend an account that is used in a way that harms others or the product.',
  },
  {
    title: 'Availability',
    body: 'We work to keep Living with Deliberate Intention running, but we do not guarantee it will always be available or error-free. Features may change as the product grows.',
  },
  {
    title: 'Which law applies',
    body: 'These terms cover use of Living with Deliberate Intention in the United States. Professional licensing and consumer privacy both follow the state where you live. If a state law gives you a right that a contract cannot waive, that state law controls for you.',
  },
  {
    title: 'This is not emergency care',
    body: 'If you are in immediate danger in the United States, call 911. That number is the same in every state and territory. For suicidal crisis or emotional distress, call or text 988. 988 is national, and the crisis center that answers is local, so the response you reach can differ by state or territory. Do not rely on Living with Deliberate Intention in a crisis.',
  },
];

const DEFAULT_PRIVACY: ContentItem[] = [
  {
    title: 'What this covers',
    body: 'This notice describes how Living with Deliberate Intention handles personal information when you use the web app in the United States. Federal law and the law of your state can both apply. State privacy laws are not the same, so this notice states what we do in every state, and where a state’s own statute asks for more.',
  },
  {
    title: 'What we collect',
    body: 'If you create an account, we store your email, the name you give us, and your sign-in session. As you use the product we also store your focus preferences, session responses, journal notes, and progress you choose to save.',
  },
  {
    title: 'How we use it',
    body: 'We use this information to run your account, keep your sessions and notes available to you, and improve the product. We do not sell your information. We do not share it for advertising.',
  },
  {
    title: 'Where it is stored',
    body: 'Account and app data are stored with our hosting and database providers so the product can run. Access is limited to what is needed to operate Living with Deliberate Intention.',
  },
  {
    title: 'Your choices',
    body: 'You can update your name and password in Settings, download a copy of your data, or delete your account. Deleting an account removes what you have written here. Those controls are how you use access, correction, and deletion, in every state.',
  },
  {
    title: 'State privacy laws',
    body: 'California, Colorado, Connecticut, Texas, Virginia, and a growing list of other states give residents rights to access, correct, and delete personal information, and to opt out of a sale. We do not sell personal information in any state. The statute that applies is the one for the state where you live.',
  },
  {
    title: 'Consumer health data',
    body: 'Wellness notes are not a medical record under HIPAA. Living with Deliberate Intention is education, not a health care provider, health plan, or insurer. Some states still treat this kind of information as consumer health data. Washington and Nevada have their own consumer health data laws. California, Connecticut, and Maryland add separate health-data rules. Most other states with a comprehensive privacy law treat health information as sensitive data and expect opt-in consent before it is used. Iowa and Utah are narrower and rely more on notice and an opt-out. We use wellness notes only to run Living with Deliberate Intention for you, in every state.',
  },
  {
    title: 'This is not emergency care',
    body: 'Living with Deliberate Intention is an educational program, not therapy or a crisis service. If you are in immediate danger in the United States, call 911. That number is the same in every state and territory. If you need to talk with someone about suicidal thoughts or emotional distress, call or text 988. Your contact is routed to a crisis center for your area, so the center that answers depends on your state or territory.',
  },
];

const seo = (key: string, value: string) =>
  text(`${key}.seoTitle`, 'Browser tab title', value, {
    hint: 'Shown on the browser tab and in search results.',
  });

const SECTION_FIELDS: Field[] = [text('title', 'Heading', ''), long('body', 'Text', '')];

export const SITE_PAGES: SitePageDef[] = [
  {
    id: 'program',
    label: 'Program description',
    path: '/',
    description: 'The standard description. It appears on Home, About, and Right for me.',
    sections: [
      {
        title: 'Name and tagline',
        fields: [
          text('program.title', 'Program title', PROGRAM_TITLE),
          text('program.subtitle', 'Subtitle', PROGRAM_SUBTITLE),
        ],
      },
      {
        title: 'Description',
        description: 'Home shows all four. About and Right for me use some of them.',
        fields: [
          long('program.p1', 'Lead paragraph', PROGRAM_PARAGRAPHS[0]),
          long('program.p2', 'Second paragraph', PROGRAM_PARAGRAPHS[1]),
          long('program.p3', 'Third paragraph', PROGRAM_PARAGRAPHS[2]),
          long('program.p4', 'Scope statement', PROGRAM_PARAGRAPHS[3], {
            hint: 'Also used on About and Right for me, so keep it a statement of what the program is not.',
          }),
        ],
      },
    ],
  },
  {
    id: 'home',
    label: 'Home',
    path: '/',
    description: 'The landing page visitors see first.',
    sections: [
      {
        title: 'Search and tab',
        fields: [
          text('home.seoTitle', 'Browser tab title', PROGRAM_NAME),
          long('home.seoDescription', 'Search description', PROGRAM_PARAGRAPHS[0]),
        ],
      },
      {
        title: 'Top of the page',
        description: 'The title, subtitle, and paragraphs come from Program description.',
        fields: [
          text('home.ctaPrimary', 'Main button', 'Get Started'),
          text('home.ctaSecondary', 'Second button', 'Sign In'),
        ],
      },
      {
        title: 'How it works',
        fields: [
          text('home.how.heading', 'Heading', 'How it works'),
          long('home.how.intro', 'Intro', 'Through this program, you move at your own pace and decide what feels relevant.'),
          items(
            'home.how.steps',
            'Steps',
            QHRT_STEPS.map((step) => ({ verb: step.verb, text: step.text })),
            'Step',
            'verb',
            [text('verb', 'Word', ''), long('text', 'Description', '')]
          ),
          text('home.how.reviewTitle', 'Link to “Right for me”: title', PUBLIC_REVIEW.title),
          text('home.how.reviewText', 'Link to “Right for me”: text', 'Read what the program involves before you sign up.'),
        ],
      },
      {
        title: 'Modules',
        fields: [
          text('home.modules.heading', 'Heading', 'Modules'),
          long('home.modules.intro', 'Intro', 'This is what Living with Deliberate Intention covers, one module at a time.'),
          items(
            'home.modules.list',
            'Modules and chapters',
            DEFAULT_MODULES,
            'Module',
            'title',
            [
              text('title', 'Module title', ''),
              items(
                'chapters',
                'Chapters',
                [],
                'Chapter',
                'title',
                [
                  text('title', 'Chapter title', ''),
                  text('kicker', 'Small label above the title', '', { optional: true }),
                  long('summary', 'Summary', '', { optional: true }),
                ]
              ),
            ]
          ),
        ],
      },
      {
        title: 'Packages',
        description: 'The package cards themselves are managed under Pricing.',
        fields: [
          text('home.pricing.heading', 'Heading', "What's right for you"),
          text('home.pricing.moreLabel', 'Link to all packages', 'Check other packages'),
        ],
      },
      {
        title: 'Why this program',
        fields: [
          text('home.why.heading', 'Heading', 'Why Living with Deliberate Intention'),
          long(
            'home.why.intro',
            'Intro',
            'A calm, self-directed way to learn, reflect, and make choices that support everyday well-being.'
          ),
          items(
            'home.why.items',
            'Points',
            DEFAULT_FEATURES,
            'Point',
            'title',
            [
              text('title', 'Title', ''),
              long('description', 'Description', ''),
            ]
          ),
        ],
      },
      {
        title: 'Questions',
        description: 'The questions and answers are edited under FAQ.',
        fields: [
          text('home.faq.heading', 'Heading', 'Frequently asked questions'),
          text(
            'home.faq.intro',
            'Intro',
            'Common questions about Living with Deliberate Intention. If yours is not here,'
          ),
          text('home.faq.linkLabel', 'Link text', 'ask a question'),
        ],
      },
      {
        title: 'Closing banner',
        description: 'Also used at the end of Right for me.',
        fields: [
          text('ready.title', 'Title', READY_TO_EXPLORE.title),
          long('ready.body', 'Text', READY_TO_EXPLORE.body),
          text('ready.button', 'Button', READY_TO_EXPLORE.cta),
        ],
      },
    ],
  },
  {
    id: 'about',
    label: 'About',
    path: '/about',
    description: 'Who the program is for, the mission, and the team.',
    sections: [
      { title: 'Search and tab', fields: [seo('about', 'About')] },
      {
        title: 'Introduction',
        description: 'The paragraphs below the title come from Program description.',
        fields: [text('about.title', 'Title', 'About Living with Deliberate Intention')],
      },
      {
        title: 'Quote',
        fields: [
          long('about.quote', 'Quote', "You can't go back and change the beginning, but you can start where you are and change the ending."),
          text('about.quoteAuthor', 'Author', 'C.S. Lewis', { optional: true }),
        ],
      },
      {
        title: 'Mission',
        fields: [
          text('about.mission.heading', 'Heading', 'Mission'),
          long(
            'about.mission.p1',
            'First paragraph',
            'Make thoughtful educational tools available to anyone working on stress, sleep, boundaries, or mindset. Learn on your schedule: no commute, no waiting room, and no pressure to finish on someone else\'s timeline.'
          ),
          long(
            'about.mission.p2',
            'Second paragraph',
            'Foundation is included with an account. Other lessons open one at a time, or all together. The work is to keep the sessions clear, the product calm, and your information protected under United States privacy law, including the law of your state.'
          ),
        ],
      },
      {
        title: 'Packages',
        fields: [text('about.access.heading', 'Heading above the package cards', 'Access')],
      },
      {
        title: 'Team',
        fields: [
          text('about.team.heading', 'Heading', 'Team'),
          items(
            'about.team.members',
            'People',
            DEFAULT_TEAM,
            'Person',
            'name',
            [text('name', 'Name', ''), text('role', 'Role', '', { optional: true }), long('bio', 'Bio', '', { optional: true })]
          ),
        ],
      },
    ],
  },
  {
    id: 'right-for-me',
    label: 'Right for me',
    path: '/right-for-me',
    description: 'What the program involves, before someone signs up.',
    sections: [
      { title: 'Search and tab', fields: [seo('rfm', 'Is This Self-Directed Program Right for Me?')] },
      {
        title: 'Top of the page',
        description: 'The paragraphs under the title come from Program description.',
        fields: [
          text('rfm.title', 'Title', 'Is This Self-Directed Program Right for Me?'),
          long(
            'rfm.intro',
            'Intro',
            'Review what the program involves before you create an account. You can read this page without signing up.'
          ),
        ],
      },
      {
        title: 'What you can do',
        fields: [
          text('rfm.through.heading', 'Heading', 'Through this program, you can:'),
          strings('rfm.through.items', 'List', THROUGH_QHRT, 'Item', { long: true }),
        ],
      },
      {
        title: 'What to expect',
        fields: [
          text('rfm.expect.heading', 'Heading', 'What to expect'),
          long(
            'rfm.expect.intro',
            'Text before the list',
            'Living with Deliberate Intention is a structured, self-directed educational program. Activities may include:'
          ),
          strings('rfm.expect.items', 'List', DEFAULT_ACTIVITIES, 'Item', { long: true }),
          long(
            'rfm.expect.note',
            'Text after the list',
            'Some activities may bring strong or uncomfortable thoughts, feelings, memories, or physical sensations into your awareness. You remain in control of your participation and may pause or stop at any time.'
          ),
        ],
      },
      {
        title: 'What it supports',
        fields: [
          text('rfm.supports.heading', 'Heading', 'What the program is designed to support'),
          strings('rfm.supports.items', 'List', DEFAULT_SUPPORTS, 'Item', { long: true }),
          long(
            'rfm.supports.note',
            'Safety note',
            'It is not emergency support. If you are in immediate danger in the United States, call 911. If you need to talk with someone about suicidal thoughts or emotional distress, call or text 988.',
            { hint: 'Shown after the scope statement from Program description.' }
          ),
        ],
      },
      {
        title: 'Closing banner',
        description: 'Shared with the Home page banner. Change it on Home.',
        fields: [],
      },
    ],
  },
  {
    id: 'faq',
    label: 'FAQ',
    path: '/faq',
    description: 'Questions and answers. They also appear on Home. The “still have a question” form is not editable.',
    sections: [
      { title: 'Search and tab', fields: [seo('faq', 'FAQ')] },
      {
        title: 'Top of the page',
        fields: [
          text('faq.title', 'Title', 'FAQ'),
          long(
            'faq.intro',
            'Intro',
            'Common questions about Living with Deliberate Intention. If yours is not here, send it at the bottom.'
          ),
        ],
      },
      {
        title: 'Questions',
        fields: [
          items(
            'faq.items',
            'Questions and answers',
            DEFAULT_FAQ,
            'Question',
            'question',
            [
              text('question', 'Question', ''),
              long('answer', 'Answer', ''),
              text('linkLabel', 'Link text after the answer', '', {
                optional: true,
                hint: 'Only the privacy answer has a link. Where it goes stays the same.',
              }),
            ]
          ),
        ],
      },
    ],
  },
  {
    id: 'testimonials',
    label: 'Testimonials',
    path: '/testimonials',
    description: 'The notes themselves come from members and are approved under Moderation.',
    sections: [
      { title: 'Search and tab', fields: [seo('testimonials', 'Testimonials')] },
      {
        title: 'Top of the page',
        fields: [
          text('testimonials.title', 'Title', 'Testimonials'),
          long(
            'testimonials.intro',
            'Intro',
            'If Living with Deliberate Intention has been useful, leave a short note. Others starting out can read it here.'
          ),
        ],
      },
    ],
  },
  {
    id: 'pricing',
    label: 'Pricing',
    path: '/pricing',
    description: 'Package cards and prices are edited under Pricing in the admin menu.',
    sections: [
      { title: 'Search and tab', fields: [seo('pricing', 'Pricing')] },
      {
        title: 'Top of the page',
        fields: [
          text('pricing.title', 'Title', 'Explore plans'),
          long(
            'pricing.intro',
            'Intro',
            'Start free with Foundation. Add one module, or open all of them with one payment.'
          ),
        ],
      },
    ],
  },
  {
    id: 'contact',
    label: 'Contact',
    path: '/contact',
    description: 'The contact form is not editable.',
    sections: [
      { title: 'Search and tab', fields: [seo('contact', 'Contact')] },
      {
        title: 'Top of the page',
        fields: [
          text('contact.title', 'Title', 'Contact'),
          long(
            'contact.intro',
            'Intro',
            'We are a small team. Start with the pages below for account, privacy, and how the product may be used.'
          ),
        ],
      },
      {
        title: 'Helpful pages',
        fields: [
          items(
            'contact.topics',
            'Tiles',
            DEFAULT_CONTACT_TOPICS,
            'Tile',
            'title',
            [
              text('title', 'Title', ''),
              long('body', 'Text', ''),
              text('label', 'Button text', ''),
            ]
          ),
        ],
      },
      {
        title: 'Safety note',
        fields: [
          long(
            'contact.crisis',
            'Text',
            'If you are in immediate danger in the United States, call 911. If you need to talk with someone, call or text 988. 911 is the same in every state and territory. 988 connects you to a local crisis center, which can differ by state. Living with Deliberate Intention is not a crisis line.'
          ),
        ],
      },
    ],
  },
  {
    id: 'terms',
    label: 'Terms',
    path: '/terms',
    description: 'Legal text. Change it with care.',
    sections: [
      { title: 'Search and tab', fields: [seo('terms', 'Terms')] },
      {
        title: 'Top of the page',
        fields: [
          text('terms.title', 'Title', 'Terms'),
          long(
            'terms.intro',
            'Intro',
            'These terms are how you and Living with Deliberate Intention agree to use the web app. If you do not agree, please do not create an account.'
          ),
        ],
      },
      {
        title: 'Sections',
        fields: [
          items('terms.sections', 'Sections', DEFAULT_TERMS, 'Section', 'title', SECTION_FIELDS),
          text('terms.updated', 'Last updated line', 'Last updated November 2, 2026.', { optional: true }),
        ],
      },
    ],
  },
  {
    id: 'privacy',
    label: 'Privacy',
    path: '/privacy',
    description: 'Legal text. Change it with care.',
    sections: [
      { title: 'Search and tab', fields: [seo('privacy', 'Privacy')] },
      {
        title: 'Top of the page',
        fields: [
          text('privacy.title', 'Title', 'Privacy'),
          long(
            'privacy.intro',
            'Intro',
            'We keep what you share as private as we can, and we only use it to run Living with Deliberate Intention for you.'
          ),
        ],
      },
      {
        title: 'Sections',
        fields: [
          items('privacy.sections', 'Sections', DEFAULT_PRIVACY, 'Section', 'title', SECTION_FIELDS),
          text('privacy.updated', 'Last updated line', 'Last updated November 2, 2026.', { optional: true }),
        ],
      },
    ],
  },
  {
    id: 'footer',
    label: 'Footer',
    path: '/',
    description: 'The strip at the bottom of every public page.',
    sections: [
      {
        title: 'Brand',
        fields: [
          text('footer.brand', 'Name', PROGRAM_NAME),
          text('footer.back', 'Back link on inner pages', 'Back to home'),
        ],
      },
      {
        title: 'Link names',
        description: 'Where each link goes is fixed.',
        fields: [
          text('footer.about', 'About', 'About'),
          text('footer.pricing', 'Pricing', 'Pricing'),
          text('footer.faq', 'FAQ', 'FAQ'),
          text('footer.testimonials', 'Testimonials', 'Testimonials'),
          text('footer.privacy', 'Privacy', 'Privacy'),
          text('footer.terms', 'Terms', 'Terms'),
          text('footer.contact', 'Contact', 'Contact'),
        ],
      },
    ],
  },
];

export const ALL_FIELDS: Field[] = SITE_PAGES.flatMap((page) => page.sections.flatMap((section) => section.fields));

export const FIELD_BY_KEY: Record<string, Field> = Object.fromEntries(ALL_FIELDS.map((field) => [field.key, field]));

export const CONTENT_DEFAULTS: Record<string, ContentValue> = Object.fromEntries(
  ALL_FIELDS.map((field) => [field.key, field.default])
);


export type ContentOverrides = Record<string, ContentValue>;

const TEXT_MAX = 400;
const LONG_MAX = 6000;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function cleanText(value: unknown, long: boolean, max?: number): string {
  if (typeof value !== 'string') return '';
  const limit = max ?? (long ? LONG_MAX : TEXT_MAX);
  const normalised = value.replace(/\r\n?/g, '\n').replace(CONTROL_CHARS, '');
  return (long ? normalised.trim() : normalised.replace(/\s*\n\s*/g, ' ').trim()).slice(0, limit);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string');
}

function isItem(value: unknown): value is ContentItem {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isItemArray(value: unknown): value is ContentItem[] {
  return Array.isArray(value) && value.every(isItem);
}

/**
 * Clean one submitted value against its field. Lists always keep the default number of
 * entries: entry N edits entry N, extras are dropped, and a missing or blank required line
 * keeps its default wording.
 */
function cleanValue(field: Field, value: unknown, fallback: ContentValue): ContentValue {
  switch (field.kind) {
    case 'text':
    case 'longtext': {
      const base = typeof fallback === 'string' ? fallback : '';
      if (typeof value !== 'string') return base;
      const next = cleanText(value, field.kind === 'longtext', field.max);
      return !next && !field.optional ? base : next;
    }
    case 'strings': {
      const base = isStringArray(fallback) ? fallback : [];
      const given = Array.isArray(value) ? value : [];
      return base.map((line, index) => {
        const next = cleanText(given[index], field.long ?? false);
        return next || line;
      });
    }
    case 'items': {
      const base = isItemArray(fallback) ? fallback : [];
      const given = Array.isArray(value) ? value : [];
      return base.map((defaultItem, index) => {
        const source = isItem(given[index]) ? (given[index] as Record<string, unknown>) : {};
        const item: ContentItem = {};
        for (const sub of field.fields) {
          item[sub.key] = cleanValue(sub, source[sub.key], defaultItem[sub.key] ?? subDefault(sub));
        }
        return item;
      });
    }
  }
}

function subDefault(field: Field): ContentValue {
  return field.kind === 'text' || field.kind === 'longtext' ? '' : [];
}

/** Keep only known fields with valid values that differ from the default. */
export function sanitizeOverrides(input: unknown): ContentOverrides {
  const source = isItem(input) ? (input as Record<string, unknown>) : {};
  const out: ContentOverrides = {};
  for (const field of ALL_FIELDS) {
    if (!(field.key in source)) continue;
    const value = cleanValue(field, source[field.key], field.default);
    if (JSON.stringify(value) === JSON.stringify(field.default)) continue;
    out[field.key] = value;
  }
  return out;
}

export type SiteContent = {
  text(key: string): string;
  strings(key: string): string[];
  items(key: string): ContentItem[];
};

/** Put edited wording on top of the default entries, so icons and link targets never change. */
function mergeItems(field: ItemsField, defaults: ContentItem[], edited: unknown): ContentItem[] {
  const given = Array.isArray(edited) ? edited : [];
  return defaults.map((defaultItem, index) => {
    const override = isItem(given[index]) ? (given[index] as ContentItem) : {};
    const merged: ContentItem = { ...defaultItem };
    for (const sub of field.fields) {
      if (!(sub.key in override)) continue;
      if (sub.kind === 'items') {
        merged[sub.key] = mergeItems(sub, isItemArray(defaultItem[sub.key]) ? (defaultItem[sub.key] as ContentItem[]) : [], override[sub.key]);
      } else {
        merged[sub.key] = override[sub.key] as ContentValue;
      }
    }
    return merged;
  });
}

export function buildContent(overrides: ContentOverrides = {}): SiteContent {
  const pick = (key: string) => (key in overrides ? overrides[key] : CONTENT_DEFAULTS[key]);
  return {
    text(key) {
      const value = pick(key);
      return typeof value === 'string' ? value : '';
    },
    strings(key) {
      const value = pick(key);
      return isStringArray(value) ? value : [];
    },
    items(key) {
      const field = FIELD_BY_KEY[key];
      if (!field || field.kind !== 'items') return [];
      return mergeItems(field, field.default, key in overrides ? overrides[key] : undefined);
    },
  };
}

/** Read helpers for fields inside an item. */
export function itemText(item: ContentItem, key: string): string {
  const value = item[key];
  return typeof value === 'string' ? value : '';
}

export function itemItems(item: ContentItem, key: string): ContentItem[] {
  const value = item[key];
  return isItemArray(value) ? value : [];
}