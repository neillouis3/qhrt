'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { TextArea, Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import FocusSessionLayout from '@/components/layout/FocusSessionLayout';
import { FocusNav, FocusPrimary } from '@/components/layout/FocusControls';
import ProgressNav from '@/components/session/ProgressNav';
type Clarifier = {
  id: string;
  body: string;
  allowsCustom: boolean;
};

type Theme = {
  id: string;
  themeKey: string;
  label: string;
  clarifiers: Clarifier[];
};

type SessionSummary = {
  id: string;
  status: 'ACTIVE' | 'COMPLETED';
  themeSnapshot: string;
  createdAt: string;
};

export default function SleepThemePicker({
  domain = 'SLEEP',
  lessonPath = '/modules/sleep',
  eyebrow = 'Sleep Education & Self-Observation',
  heading = 'Choose one reflection theme',
  intro = 'Select one theme and one clarifying statement. This stays in Sleep Education. The guided breathing reflection starts only after you launch it, and each launch is stored as its own session.',
}: {
  domain?: string;
  lessonPath?: string;
  eyebrow?: string;
  heading?: string;
  intro?: string;
}) {
  const router = useRouter();
  const [themes, setThemes] = useState<Theme[]>([]);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [themeId, setThemeId] = useState('');
  const [clarifierId, setClarifierId] = useState('');
  const [custom, setCustom] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [themeResponse, sessionResponse] = await Promise.all([
          fetch(`/api/reflection/themes?locale=en&domain=${encodeURIComponent(domain)}`, { credentials: 'same-origin' }),
          fetch('/api/reflection/sessions', { credentials: 'same-origin' }),
        ]);
        const themeBody = (await themeResponse.json()) as { themes?: Theme[]; error?: string };
        const sessionBody = (await sessionResponse.json()) as { sessions?: SessionSummary[]; error?: string };
        if (cancelled) return;
        if (!themeResponse.ok) {
          setMessage(themeBody.error || 'The theme list is not available yet.');
          return;
        }
        setThemes(themeBody.themes ?? []);
        if (sessionResponse.ok) setSessions(sessionBody.sessions ?? []);
      } catch {
        if (!cancelled) setMessage('The theme list is not available yet.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [domain]);

  const [step, setStep] = useState<'theme' | 'statement'>('theme');

  const theme = themes.find((item) => item.id === themeId) ?? null;
  const clarifier = theme?.clarifiers.find((item) => item.id === clarifierId) ?? null;
  const needsCustom = Boolean(clarifier?.allowsCustom || theme?.themeKey === 'OTHER' || theme?.themeKey === 'LT_OTHER');
  const ready = Boolean(theme && (!needsCustom || custom.trim()));
  const hasStatementStep = Boolean(theme && (theme.clarifiers.length > 0 || needsCustom));
  const onStatement = step === 'statement' && hasStatementStep;

  const begin = async () => {
    if (!theme || saving) return;
    setSaving(true);
    setMessage('');
    try {
      const response = await fetch('/api/reflection/sessions', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          themeId: theme.id,
          clarifierId: clarifier?.id,
          customClarifierText: needsCustom ? custom.trim() : '',
          locale: 'en',
          sourceModuleProgressId: lessonPath,
        }),
      });
      const body = (await response.json()) as { session?: { id: string }; error?: string; code?: string };
      if (response.status === 503 || body.code === 'SCHEMA_MISSING') {
        const local = {
          id: 'local',
          status: 'ACTIVE',
          state: 'THEME_INTRO',
          sourceDomain: domain,
          themeKey: theme.themeKey,
          themeSnapshot: theme.label,
          clarifierSnapshot: needsCustom ? custom.trim() : (clarifier?.body ?? ''),
          customClarifierText: needsCustom ? custom.trim() : '',
          breathPhase: 'ask',
          ratings: [],
          perspectiveText: '',
          observationChoice: '',
          observationNote: '',
          nextStep: '',
        };
        sessionStorage.setItem('qhrt.reflection.local', JSON.stringify(local));
        router.push('/reflection?session=local');
        return;
      }
      if (!response.ok || !body.session) {
        setMessage(body.error || 'The reflection could not be started.');
        return;
      }
      router.push(`/reflection?session=${body.session.id}`);
    } catch {
      setMessage('The reflection could not be started.');
    } finally {
      setSaving(false);
    }
  };

  const progress = (
    <ProgressNav
      items={[
        {
          id: 'theme',
          index: '1',
          label: 'Choose a theme',
          status: onStatement ? 'complete' : 'current',
        },
        {
          id: 'statement',
          index: '2',
          label: 'Clarifying statement',
          status: onStatement ? 'current' : 'upcoming',
        },
      ]}
      onSelect={(id) => {
        if (id === 'theme') setStep('theme');
        if (id === 'statement' && hasStatementStep) setStep('statement');
      }}
    />
  );

  return (
    <FocusSessionLayout
      wide
      progressLabel={eyebrow}
      progress={progress}
      actions={
        <FocusNav
          leaveHref={lessonPath}
          onBack={onStatement ? () => setStep('theme') : undefined}
          primary={
            !theme ? null : hasStatementStep && !onStatement ? (
              <FocusPrimary label="Continue" onPress={() => setStep('statement')} />
            ) : (
              <FocusPrimary
                label="Begin Guided QHRT Reflection"
                isDisabled={!ready}
                isPending={saving}
                onPress={() => void begin()}
              />
            )
          }
        />
      }
    >
      <div className="flex flex-col gap-8">
        <div className="flex max-w-2xl flex-col gap-3">
          <Typography type="body-xs" color="muted">
            {eyebrow}
          </Typography>
          <Typography type="h1" weight="normal">
            {onStatement ? 'Add a clarifying statement' : heading}
          </Typography>
          <Typography type="body-sm" color="muted">
            {onStatement
              ? `Optional. Pick the one that fits ${theme?.label} best for you, or begin without one.`
              : intro}
          </Typography>
        </div>

        {onStatement ? null : sessions
          .filter((item) => item.status === 'ACTIVE')
          .map((item) => (
            <Link
              key={item.id}
              href={`/reflection?session=${item.id}`}
              className="group flex items-center gap-4 rounded-2xl bg-brand/10 px-4 py-3 transition-colors hover:bg-brand/15"
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-xs text-muted">You have a reflection in progress</span>
                <span className="truncate text-sm font-medium">{item.themeSnapshot}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1 text-sm text-brand">
                Continue
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  size={16}
                  strokeWidth={1.75}
                  className="transition-transform group-hover:translate-x-0.5"
                />
              </span>
            </Link>
          ))}

        {loading ? <Typography type="body-sm" color="muted">Loading themes…</Typography> : null}
        {message ? <Typography type="body-sm" color="muted">{message}</Typography> : null}

        {!onStatement && themes.length > 0 ? (
          <div role="radiogroup" aria-label="Themes" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {themes.map((item) => (
              <OptionTile
                key={item.id}
                label={item.label}
                selected={themeId === item.id}
                onSelect={() => {
                  setThemeId(themeId === item.id ? '' : item.id);
                  setClarifierId('');
                  setCustom('');
                }}
              />
            ))}
          </div>
        ) : null}

        {onStatement && theme ? (
          <div className="flex flex-col gap-3">
            <div role="radiogroup" aria-label="Clarifying statement" className="grid gap-2">
              {theme.clarifiers.map((item) => (
                <OptionTile
                  key={item.id}
                  label={item.body}
                  selected={clarifierId === item.id}
                  onSelect={() => {
                    const next = clarifierId === item.id ? '' : item.id;
                    setClarifierId(next);
                    if (!next) setCustom('');
                  }}
                />
              ))}
            </div>
            {needsCustom ? (
              <TextArea
                fullWidth
                rows={4}
                aria-label="Your statement"
                value={custom}
                onChange={(event) => setCustom(event.target.value)}
                placeholder="Write the statement that fits"
              />
            ) : null}
          </div>
        ) : null}
      </div>
    </FocusSessionLayout>
  );
}

function OptionTile({ label, selected, onSelect }: { label: string; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`flex items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm transition-colors duration-200 ${
        selected ? 'bg-brand/12 text-foreground ring-1 ring-brand/60' : 'bg-default/25 hover:bg-default/45'
      }`}
    >
      <span
        className={`grid size-4.5 shrink-0 place-items-center rounded-full transition-colors ${
          selected ? 'bg-brand text-background' : 'ring-1 ring-foreground/25'
        }`}
      >
        {selected ? <HugeiconsIcon icon={Tick02Icon} size={11} strokeWidth={3} /> : null}
      </span>
      <span className={selected ? 'font-medium' : ''}>{label}</span>
    </button>
  );
}
