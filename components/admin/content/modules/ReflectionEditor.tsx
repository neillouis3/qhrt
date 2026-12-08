'use client';

import { useState } from 'react';
import type { GuideStep } from '@/lib/modules';
import { reflectionDomainFromSteps } from '@/lib/modules';
import {
  REFLECTION_CUES,
  REFLECTION_SCREENS,
  REFLECTION_STEP_KEYS,
  reflectionSpeech,
  type ReflectionCue,
} from '@/lib/reflection';
import { Field, inputClass } from '../assessments/fields';

const DOMAIN_OPTIONS = [
  { id: 'SLEEP', label: 'Sleep' },
  { id: 'LIFE_TRANSITIONS', label: 'Life Transitions' },
];

const blankScreen = (key: string): GuideStep => ({
  key,
  title: '',
  paragraphs: [],
  points: [],
  section: null,
  voiceover: '',
  domain: null,
});

/** Every reflection screen in player order, plus anything else the lesson already had. */
export function reflectionSteps(steps: GuideStep[]): GuideStep[] {
  const byKey = new Map(steps.map((step) => [step.key, step]));
  const screens = REFLECTION_SCREENS.map((screen) => byKey.get(screen.key) ?? blankScreen(screen.key));
  const known = new Set(REFLECTION_SCREENS.map((screen) => screen.key));
  return [...screens, ...steps.filter((step) => !known.has(step.key))];
}

function cueFor(key: string): ReflectionCue | undefined {
  return REFLECTION_CUES.find((cue) => REFLECTION_STEP_KEYS[cue] === key);
}

function lines(value: string): string[] {
  return value.split('\n');
}

export function ReflectionEditor({
  title,
  description,
  steps,
  onDetails,
  onChange,
}: {
  title: string;
  description: string;
  steps: GuideStep[];
  onDetails: (patch: { title?: string; description?: string }) => void;
  onChange: (steps: GuideStep[]) => void;
}) {
  const [active, setActive] = useState(0);
  const domain = reflectionDomainFromSteps(steps);
  const screen = REFLECTION_SCREENS[active]!;
  const step = steps.find((item) => item.key === screen.key) ?? blankScreen(screen.key);
  const cue = cueFor(screen.key);

  const update = (patch: Partial<GuideStep>) => {
    onChange(steps.map((item) => (item.key === screen.key ? { ...item, ...patch } : item)));
  };

  const setDomain = (next: string) => {
    const first = REFLECTION_SCREENS[0]!.key;
    onChange(steps.map((item) => ({ ...item, domain: item.key === first ? next : null })));
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <Field label="Chapter title" required>
          <input className={inputClass} value={title} onChange={(event) => onDetails({ title: event.target.value })} />
        </Field>
        <Field label="Description">
          <input
            className={inputClass}
            value={description}
            onChange={(event) => onDetails({ description: event.target.value })}
          />
        </Field>
        <Field label="Themes from" hint="Members pick one of these reflection themes before the screens below start.">
          <select className={inputClass} value={domain} onChange={(event) => setDomain(event.target.value)}>
            {DOMAIN_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium">Screens</p>
          <p className="text-xs text-muted">
            The order, ratings and breathing are fixed. Edit the words on each screen. Anything left empty uses the
            built-in wording.
          </p>
        </div>
        <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
          <nav aria-label="Reflection screens" className="flex flex-col gap-0.5">
            {REFLECTION_SCREENS.map((item, index) => {
              const selected = index === active;
              const edited = steps.find((entry) => entry.key === item.key);
              const custom = Boolean(
                edited &&
                  (edited.title || edited.paragraphs.length || edited.points.length || edited.section || edited.voiceover)
              );
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-current={selected ? 'step' : undefined}
                  onClick={() => setActive(index)}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2 text-start text-sm transition-colors ${
                    selected ? 'bg-default/50 text-foreground' : 'text-muted hover:bg-default/30 hover:text-foreground'
                  }`}
                >
                  <span className="w-5 shrink-0 text-xs tabular-nums opacity-70">{index + 1}</span>
                  <span className="min-w-0 flex-1 truncate">{edited?.title || item.name}</span>
                  {custom ? <span className="size-1.5 shrink-0 rounded-full bg-brand" aria-label="Edited" /> : null}
                </button>
              );
            })}
          </nav>

          <div className="flex flex-col gap-4 rounded-2xl bg-default/30 p-5">
            <p className="text-xs text-muted">
              Screen {active + 1} of {REFLECTION_SCREENS.length}
            </p>
            <Field label="Title" hint="Shown as the heading and in the member's progress list.">
              <input
                className={inputClass}
                placeholder={screen.name}
                value={step.title}
                onChange={(event) => update({ title: event.target.value })}
              />
            </Field>
            <Field label="On-screen text" hint={screen.hint ?? 'One paragraph per line.'}>
              <textarea
                className={inputClass}
                rows={4}
                value={step.paragraphs.join('\n')}
                onChange={(event) => update({ paragraphs: lines(event.target.value) })}
              />
            </Field>
            {screen.points ? (
              <Field label="Points" hint={screen.pointsHint ?? 'One point per line. Shown as a short list under the text.'}>
                <textarea
                  className={inputClass}
                  rows={3}
                  value={step.points.join('\n')}
                  onChange={(event) => update({ points: lines(event.target.value) })}
                />
              </Field>
            ) : null}
            {screen.button ? (
              <Field label="Continue button">
                <input
                  className={inputClass}
                  placeholder="Continue"
                  value={step.section ?? ''}
                  onChange={(event) => update({ section: event.target.value || null })}
                />
              </Field>
            ) : null}
            <Field
              label="Voiceover"
              hint="Spoken aloud on this screen. {theme} and {statement} are filled in with what the member chose."
            >
              <textarea
                className={inputClass}
                rows={5}
                placeholder={cue ? reflectionSpeech(cue, '{theme}', '{statement}', domain) : ''}
                value={step.voiceover}
                onChange={(event) => update({ voiceover: event.target.value })}
              />
            </Field>
          </div>
        </div>
      </div>
    </div>
  );
}
