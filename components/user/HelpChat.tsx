'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  ArrowUp02Icon,
  Cancel01Icon,
  HelpCircleIcon,
} from '@hugeicons/core-free-icons';
import CrisisResources from '@/components/ui/CrisisResources';
import AskSupportForm from '@/components/user/AskSupportForm';
import { pathEnabled, useAppSettings } from '@/hooks/useAppSettings';

type Topic = {
  id: string;
  /** What the member "says" when they tap this topic. */
  label: string;
  keywords: string[];
  text: string;
  steps?: string[];
  tip?: string;
  links?: { label: string; href: string }[];
  more?: string[];
};

const TOPICS: Topic[] = [
  {
    id: 'urgent',
    label: 'I need urgent help',
    keywords: ['suicid', 'kill myself', 'end my life', 'hurt myself', 'self harm', 'self-harm', 'emergency', 'crisis', 'not safe', 'unsafe', 'urgent'],
    text: 'If you might act on thoughts of harming yourself, or you’re in danger right now, please reach out. You don’t have to go through this alone.',
  },
  {
    id: 'start',
    label: 'How does QHRT work?',
    keywords: ['start', 'begin', 'new here', 'first time', 'how does', 'how do i use', 'what do i do', 'lost', 'confused', 'work'],
    text: 'QHRT is a set of short, self-paced modules plus a few everyday tools. There’s no schedule to keep up with.',
    steps: [
      'Home shows one suggested next step each time you visit.',
      'Lessons holds the modules. Each one is split into chapters of a few minutes.',
      'The journal and quick practices (breathing, grounding, a one-minute pause) are always open.',
      'Your profile keeps your progress, certificates and messages with the team.',
    ],
    tip: 'New here? Starting out walks you through the first few minutes.',
    links: [
      { label: 'Starting out', href: '/starting-out' },
      { label: 'Browse lessons', href: '/lessons' },
    ],
    more: ['progress', 'access', 'journal'],
  },
  {
    id: 'progress',
    label: 'Does my progress save?',
    keywords: ['progress', 'save', 'saved', 'continue', 'resume', 'left off', 'lost my', 'chapter', 'module', 'lesson', 'course'],
    text: 'Yes. Each chapter saves the moment you finish it, so you can stop anytime.',
    steps: [
      'Leave in the middle of a module and Home will offer to continue where you stopped.',
      'Lessons shows how many chapters you’ve done in each module.',
      'Finished chapters stay finished, even if you go back to review them.',
    ],
    tip: 'Prefer seeing every question at once? Settings → Appearance → Module questions → All on one page.',
    links: [{ label: 'Go to Lessons', href: '/lessons' }],
    more: ['certificates', 'access'],
  },
  {
    id: 'access',
    label: 'Why is a module locked?',
    keywords: ['locked', 'lock', 'unlock', 'free', 'included', 'access', 'cant open', 'can’t open', 'paywall'],
    text: 'Some things come with every account, and other modules open with a package.',
    steps: [
      'Always included: the Foundation lesson, your journal and all the quick practices.',
      'Other modules open as soon as you buy a package that includes them.',
      'Settings → Billing → Packages shows what’s open, what you can add, and any expiry date.',
    ],
    links: [{ label: 'See packages', href: '/settings?tab=billing&view=packages' }],
    more: ['buy', 'promo'],
  },
  {
    id: 'certificates',
    label: 'How do I get a certificate?',
    keywords: ['certificate', 'badge', 'award', 'achievement', 'finished', 'complete', 'download'],
    text: 'Finish every chapter in a module and you’ll earn its badge and certificate right away.',
    steps: [
      'Your newest badges show on your profile’s Overview.',
      'Open a certificate to view it full size, or download or print it.',
      'The Completed tab on your profile lists everything you’ve finished, with dates.',
    ],
    links: [{ label: 'My certificates', href: '/profile/certificates' }],
    more: ['progress'],
  },
  {
    id: 'journal',
    label: 'How should I use the journal?',
    keywords: ['journal', 'diary', 'mood', 'write', 'entry', 'entries', 'what to write'],
    text: 'Write as much or as little as you like. One honest sentence is enough.',
    steps: [
      'Pick how today feels, then add a few words if you want to.',
      'Stuck? Try “What took most of my energy today?” or “One thing that went okay.”',
      'Look back over past entries to notice patterns across weeks.',
    ],
    links: [{ label: 'Open journal', href: '/journal' }],
    more: ['privacy', 'feelings'],
  },
  {
    id: 'feelings',
    label: 'I feel overwhelmed',
    keywords: ['overwhelm', 'stress', 'anxious', 'anxiety', 'panic', 'calm', 'breath', 'breathe', 'sad', 'tired', 'cant sleep', 'can’t sleep', 'sleep', 'angry', 'upset', 'bad day'],
    text: 'That’s okay. It can help to slow your body down first, before trying to think it through.',
    steps: [
      'Slow breathing: follow the shape in and out for two minutes.',
      'Grounding: name a few things you can see, hear and feel around you.',
      'One-minute pause: one quiet minute with nothing to fix.',
    ],
    tip: 'If this feels like more than a rough moment, urgent help is always here.',
    links: [
      { label: 'Slow breathing · 2 min', href: '/breathe' },
      { label: 'Grounding · 2 min', href: '/wind-down/grounding' },
      { label: 'One-minute pause', href: '/pause' },
    ],
    more: ['urgent', 'journal'],
  },
  {
    id: 'billing',
    label: 'Paying and packages',
    keywords: ['pay', 'paid', 'plan', 'price', 'pricing', 'cost', 'billing', 'card', 'charge', 'charged', 'subscription', 'subscribe', 'cancel', 'renew'],
    text: 'Packages are one-time payments. There’s no subscription, so nothing renews and there’s nothing to cancel.',
    steps: [
      'Settings → Billing shows what you’ve spent and which modules are open.',
      'Packages lists what you own and what you can add.',
      'Payment history lists every purchase with its date, amount and reference.',
    ],
    links: [{ label: 'Billing', href: '/settings?tab=billing' }],
    more: ['buy', 'receipts', 'promo', 'refund'],
  },
  {
    id: 'buy',
    label: 'How do I buy a package?',
    keywords: ['buy', 'purchase', 'upgrade', 'package', 'bundle', 'checkout'],
    text: 'It takes about a minute.',
    steps: [
      'Open Settings → Billing → Packages.',
      'Choose a package and select Unlock.',
      'Pay at checkout. The modules open as soon as payment goes through.',
    ],
    tip: 'Have a promo code? Enter it at checkout, before you pay.',
    links: [{ label: 'Packages', href: '/settings?tab=billing&view=packages' }],
    more: ['promo', 'receipts'],
  },
  {
    id: 'receipts',
    label: 'Where are my receipts?',
    keywords: ['receipt', 'invoice', 'proof', 'statement', 'history', 'tax'],
    text: 'Every purchase is kept in Settings → Billing → Payment history, with the date, amount and a reference number.',
    tip: 'To get a copy by email too, turn on Email receipts at the bottom of the Billing page.',
    links: [{ label: 'Payment history', href: '/settings?tab=billing&view=history' }],
    more: ['refund'],
  },
  {
    id: 'promo',
    label: 'Using a promo code',
    keywords: ['promo', 'code', 'coupon', 'discount', 'voucher'],
    text: 'Enter the code in the promo code field at checkout, before you pay. The new total shows before you confirm.',
    tip: 'Code not working, or forgot to use it? Message the team with the code and we’ll take a look.',
    more: ['buy'],
  },
  {
    id: 'refund',
    label: 'Getting a refund',
    keywords: ['refund', 'money back', 'wrong charge', 'charged twice', 'double charge', 'dispute'],
    text: 'Refunds are handled by a person on the team. Send a message with the purchase date, or the reference from Payment history, and we’ll sort it out, usually within a day.',
    more: ['receipts'],
  },
  {
    id: 'account',
    label: 'Account and sign-in',
    keywords: ['account', 'profile', 'name', 'photo', 'avatar', 'picture', 'email address', 'change email', 'sign in', 'log in', 'login'],
    text: 'Everything about your account is in Settings → Account.',
    steps: [
      'Name and photo: change them at the top, then Save.',
      'Password: Account security → Change password.',
      'Signed in somewhere you don’t recognise? Devices → Log out of all devices. You stay signed in here.',
    ],
    links: [{ label: 'Account settings', href: '/settings?tab=profile' }],
    more: ['password', 'appearance', 'notifications'],
  },
  {
    id: 'password',
    label: 'I forgot my password',
    keywords: ['password', 'forgot', 'reset', 'locked out', 'cant log', 'can’t log', 'cant sign', 'can’t sign'],
    text: 'You can set a new password from the sign-in page.',
    steps: [
      'Log out, or open the sign-in page in a private window.',
      'Select Forgot password?, enter your email, then Send reset link.',
      'Open the link we email you and choose a new password.',
    ],
    tip: 'Still signed in and just want a new one? Settings → Account → Account security → Change password.',
    more: ['account'],
  },
  {
    id: 'notifications',
    label: 'Reminders and emails',
    keywords: ['notification', 'reminder', 'remind', 'emails', 'spam', 'unsubscribe', 'alert', 'bell', 'sound', 'quiet'],
    text: 'You decide what reaches you in Settings → Notifications.',
    steps: [
      'In the app: choose what the bell shows, like next steps and streak notes.',
      'On this device: browser notifications, sound, and quiet hours at night.',
      'Email: reminders, journal prompts, a weekly digest, and module updates.',
    ],
    tip: 'Receipts and changes to your access are always emailed.',
    links: [{ label: 'Notification settings', href: '/settings?tab=notifications' }],
    more: ['appearance'],
  },
  {
    id: 'appearance',
    label: 'Dark mode and language',
    keywords: ['dark', 'light', 'theme', 'mode', 'colour', 'color', 'contrast', 'language', 'french', 'text size', 'appearance'],
    text: 'Settings → Appearance lets you make QHRT comfortable to look at.',
    steps: [
      'Theme mode: follow your device, or stay light or dark.',
      'Increase contrast for stronger edges.',
      'Language changes menus and common labels. Lesson content stays in its original language for now.',
    ],
    links: [{ label: 'Appearance settings', href: '/settings?tab=appearance' }],
    more: ['notifications'],
  },
  {
    id: 'privacy',
    label: 'Privacy and my data',
    keywords: ['privacy', 'private', 'data', 'delete', 'export', 'download my', 'who can see', 'secure', 'safe'],
    text: 'Your journal and reflections belong to your account, and you can take a copy anytime.',
    steps: [
      'Settings → Your data → Download my data saves everything in one file.',
      'Questions about what’s stored, or want your account deleted? Message the team and a person will handle it.',
    ],
    links: [{ label: 'Your data', href: '/settings?tab=data' }],
    more: ['account'],
  },
  {
    id: 'person',
    label: 'Talk to a person',
    keywords: ['person', 'human', 'someone', 'talk to', 'contact', 'support', 'help me', 'agent', 'staff', 'team', 'real'],
    text: '',
  },
];

const MENU = ['start', 'billing', 'account', 'progress', 'feelings', 'person'];

type Message = {
  id: number;
  from: 'me' | 'bot';
  text: string;
  topic?: string;
  choices?: string[];
};

const topicById = (id: string) => TOPICS.find((topic) => topic.id === id);

function matchTopic(text: string): Topic | null {
  const input = text.toLowerCase().replace(/\s+/g, ' ').trim();
  let best: Topic | null = null;
  let bestScore = 0;
  for (const topic of TOPICS) {
    const score = topic.keywords.reduce((sum, word) => sum + (input.includes(word) ? word.length : 0), 0);
    if (topic.id === 'urgent' && score > 0) return topic;
    if (score > bestScore) {
      best = topic;
      bestScore = score;
    }
  }
  return best;
}

const GREETING: Message = {
  id: 0,
  from: 'bot',
  text: 'Hi! Ask me anything about using QHRT, or pick a topic below.',
  choices: MENU,
};

const ICON_BUTTON =
  'grid size-8 shrink-0 place-items-center rounded-full text-muted transition-colors duration-200 hover:bg-default/40 hover:text-foreground';
const CHIP =
  'rounded-full border border-border px-3 py-1 text-xs transition-colors duration-200 hover:bg-default/40';

export default function HelpChat({ label = 'Help' }: { label?: string }) {
  const settings = useAppSettings();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'bot' | 'person'>('bot');
  const [messages, setMessages] = useState<Message[]>([GREETING]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const nextId = useRef(1);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const canAskPerson = settings.supportEnabled;
  const available = (id: string) => id !== 'person' || canAskPerson;

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages, typing, view]);

  useEffect(() => {
    if (!open) return;
    const focus = window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 120);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(focus);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const push = (message: Omit<Message, 'id'>) =>
    setMessages((current) => [...current, { ...message, id: nextId.current++ }]);

  const showMenu = () => push({ from: 'bot', text: 'Sure. What would you like to know about?', choices: MENU });

  const reply = (topic: Topic | null | undefined) => {
    setTyping(true);
    const delay = 550 + Math.min(500, (topic?.text.length ?? 60) * 3);
    window.setTimeout(() => {
      setTyping(false);
      if (!topic) {
        push({
          from: 'bot',
          text: canAskPerson
            ? 'I don’t have an answer for that yet. A person on the team can help, or one of these might be close.'
            : 'I don’t have an answer for that yet. One of these might be close.',
          choices: ['person', 'start', 'billing', 'account'],
        });
        return;
      }
      if (topic.id === 'person') {
        if (canAskPerson) {
          push({ from: 'bot', text: 'Of course. I’ll open a message to the QHRT team.' });
          window.setTimeout(() => setView('person'), 600);
        } else {
          push({
            from: 'bot',
            text: 'Messaging the team is paused right now. These might help in the meantime.',
            choices: ['start', 'billing', 'account'],
          });
        }
        return;
      }
      push({
        from: 'bot',
        text: topic.text,
        topic: topic.id,
        choices: topic.id === 'urgent' ? undefined : [...(topic.more ?? []), 'person'],
      });
    }, delay);
  };

  const choose = (id: string) => {
    const topic = topicById(id);
    if (!topic || typing) return;
    push({ from: 'me', text: topic.label });
    reply(topic);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const text = input.trim();
    if (!text || typing) return;
    setInput('');
    push({ from: 'me', text });
    reply(matchTopic(text));
  };

  const restart = () => {
    setMessages([GREETING]);
    setView('bot');
    setTyping(false);
  };

  const last = messages[messages.length - 1];

  return (
    <>
      <section
        role="dialog"
        aria-label="Help"
        inert={!open}
        data-open={open}
        className="help-panel fixed inset-x-3 bottom-20 z-40 flex h-[min(38rem,calc(100dvh-7rem))] flex-col overflow-hidden rounded-3xl border border-border bg-background shadow-[0_24px_60px_-24px_rgba(15,23,42,0.45)] sm:inset-x-auto sm:right-6 sm:bottom-22 sm:w-[24rem]"
      >
        <header className="flex items-center gap-3 border-b border-border px-4 py-3">
          {view === 'person' ? (
            <button type="button" onClick={() => setView('bot')} aria-label="Back to quick answers" className={ICON_BUTTON}>
              <HugeiconsIcon icon={ArrowLeft01Icon} size={16} strokeWidth={1.75} />
            </button>
          ) : (
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand/10 text-brand">
              <HugeiconsIcon icon={HelpCircleIcon} size={16} strokeWidth={1.75} />
            </span>
          )}
          <div key={view} className="help-screen-in flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-medium">{view === 'person' ? 'Message the team' : 'Need a hand?'}</span>
            <span className="truncate text-xs text-muted">
              {view === 'person' ? 'A real person replies, usually within a day' : 'Quick answers, or reach a person'}
            </span>
          </div>
          {view === 'bot' && messages.length > 1 ? (
            <button
              type="button"
              onClick={restart}
              className="shrink-0 rounded-full px-2 py-1 text-xs text-muted transition-colors duration-200 hover:bg-default/40 hover:text-foreground"
            >
              Start over
            </button>
          ) : null}
          <button type="button" onClick={() => setOpen(false)} aria-label="Close help" className={ICON_BUTTON}>
            <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={1.75} />
          </button>
        </header>

        <div ref={scrollRef} className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-4">
          {view === 'person' ? (
            <div key="person" className="help-screen-in">
              <AskSupportForm compact onNavigate={() => setOpen(false)} />
            </div>
          ) : (
            <div key="bot" className="help-screen-in flex flex-col gap-3">
              {messages.map((message) => {
                if (message.from === 'me') {
                  return (
                    <p
                      key={message.id}
                      className="help-message-in max-w-[80%] self-end rounded-2xl rounded-br-md bg-foreground px-3.5 py-2 text-sm text-background"
                    >
                      {message.text}
                    </p>
                  );
                }
                const topic = message.topic ? topicById(message.topic) : undefined;
                const links = (topic?.links ?? []).filter((link) => pathEnabled(settings, link.href));
                const isLast = message.id === last?.id;
                return (
                  <div key={message.id} className="help-message-in flex max-w-[94%] flex-col gap-2 self-start">
                    <div className="flex flex-col gap-2.5 rounded-2xl rounded-bl-md bg-default/40 px-3.5 py-2.5 text-sm leading-relaxed">
                      <p>{message.text}</p>
                      {topic?.steps ? (
                        <ol className="flex flex-col gap-1.5">
                          {topic.steps.map((step, index) => (
                            <li key={step} className="flex gap-2.5">
                              <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-background text-[11px] tabular-nums text-muted">
                                {index + 1}
                              </span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ol>
                      ) : null}
                      {topic?.tip ? (
                        <p className="border-t border-foreground/10 pt-2 text-xs text-muted">{topic.tip}</p>
                      ) : null}
                    </div>
                    {topic?.id === 'urgent' ? <CrisisResources variant="compact" /> : null}
                    {links.map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        onClick={() => setOpen(false)}
                        className="group flex items-center justify-between gap-2 rounded-xl border border-border px-3.5 py-2 text-sm transition-colors duration-200 hover:bg-default/30"
                      >
                        {link.label}
                        <HugeiconsIcon
                          icon={ArrowRight01Icon}
                          size={14}
                          strokeWidth={1.75}
                          className="text-muted transition-transform duration-200 group-hover:translate-x-0.5"
                        />
                      </Link>
                    ))}
                    {isLast && !typing ? (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {(message.choices ?? []).filter(available).map((id) => (
                          <button key={id} type="button" onClick={() => choose(id)} className={CHIP}>
                            {topicById(id)?.label}
                          </button>
                        ))}
                        {message.choices !== MENU ? (
                          <button
                            type="button"
                            onClick={showMenu}
                            className="rounded-full px-3 py-1 text-xs text-muted transition-colors duration-200 hover:bg-default/40 hover:text-foreground"
                          >
                            Other topics
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}
              {typing ? (
                <span
                  className="help-message-in flex w-fit items-center gap-1 self-start rounded-2xl rounded-bl-md bg-default/40 px-3.5 py-3"
                  aria-label="Typing"
                >
                  {[0, 160, 320].map((delay) => (
                    <span
                      key={delay}
                      className="size-1.5 animate-pulse rounded-full bg-muted"
                      style={{ animationDelay: `${delay}ms` }}
                    />
                  ))}
                </span>
              ) : null}
            </div>
          )}
        </div>

        {view === 'bot' ? (
          <form onSubmit={submit} className="flex items-center gap-2 border-t border-border px-3 py-3">
            <input
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask a question, e.g. “where are my receipts?”"
              aria-label="Your question"
              tabIndex={open ? 0 : -1}
              className="h-10 min-w-0 flex-1 rounded-full bg-default/35 px-4 text-sm outline-none transition-colors duration-200 placeholder:text-muted focus:bg-default/50"
            />
            <button
              type="submit"
              disabled={!input.trim() || typing}
              aria-label="Send"
              tabIndex={open ? 0 : -1}
              className="grid size-10 shrink-0 place-items-center rounded-full bg-foreground text-background transition-opacity duration-200 disabled:opacity-30"
            >
              <HugeiconsIcon icon={ArrowUp02Icon} size={16} strokeWidth={2} />
            </button>
          </form>
        ) : null}
      </section>

      <button
        type="button"
        aria-label={open ? 'Close help' : label}
        aria-expanded={open}
        title={label}
        onClick={() => setOpen((value) => !value)}
        className="fixed right-5 bottom-5 z-40 grid size-12 place-items-center rounded-full border border-border bg-background text-foreground shadow-[0_12px_30px_-12px_rgba(15,23,42,0.45)] transition-transform duration-300 ease-out hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none sm:right-6 sm:bottom-6"
      >
        <span className="relative grid size-5 place-items-center">
          <HugeiconsIcon
            icon={HelpCircleIcon}
            size={20}
            strokeWidth={1.5}
            className={`absolute transition-all duration-300 ease-out ${open ? 'scale-50 -rotate-90 opacity-0' : 'scale-100 rotate-0 opacity-100'}`}
          />
          <HugeiconsIcon
            icon={Cancel01Icon}
            size={20}
            strokeWidth={1.5}
            className={`absolute transition-all duration-300 ease-out ${open ? 'scale-100 rotate-0 opacity-100' : 'scale-50 rotate-90 opacity-0'}`}
          />
        </span>
      </button>
    </>
  );
}
