'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTheme } from 'next-themes';
import { useRouter } from 'next/navigation';
import { Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowRight01Icon,
  DashboardSpeedIcon,
  FastForwardIcon,
  FullScreenIcon,
  CollapseIcon,
  PaintBoardIcon,
  PauseIcon,
  PlayIcon,
  Settings01Icon,
  VolumeHighIcon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';
import FocusSessionLayout from '@/components/layout/FocusSessionLayout';
import { FocusIconButton, FocusNav, FocusPrimary } from '@/components/layout/FocusControls';
import { FocusContentSkeleton } from '@/components/layout/PageSkeleton';
import ProgressNav from '@/components/session/ProgressNav';
import Modal from '@/components/ui/Modal';
import { useSession } from '@/hooks/useSession';
import { speakInBrowser } from '@/lib/browserSpeech';
import { speechFromSlide, type GuideStep } from '@/lib/modules';
import SlideStage from '@/components/slides/SlideStage';
import { writeStartingOutDone } from '@/lib/startingOut';

interface DeckPayload {
  module: { id: string; slug: string; title: string };
  lesson: { id: string; position: number; title: string; kind?: string; steps: GuideStep[] };
}

const VOICE_RATES = [
  { id: 'slower', label: 'Slower', rate: 0.85 },
  { id: 'natural', label: 'Natural', rate: 0.95 },
  { id: 'faster', label: 'Faster', rate: 1.1 },
] as const;

type VoiceRateId = (typeof VOICE_RATES)[number]['id'];

function SettingRow({
  icon,
  label,
  value,
  checked,
  disabled,
  onClick,
}: {
  icon: IconSvgElement;
  label: string;
  value?: string;
  checked?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || !onClick}
      className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors hover:bg-default/40 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent"
    >
      <HugeiconsIcon icon={icon} size={18} strokeWidth={1.5} className="shrink-0 text-foreground" />
      <span className="min-w-0 flex-1 truncate text-sm">{label}</span>
      {typeof checked === 'boolean' ? (
        <span
          aria-hidden
          className={`grid size-4 shrink-0 place-items-center rounded border ${
            checked ? 'border-brand bg-brand text-white' : 'border-border bg-background'
          }`}
        >
          {checked ? (
            <svg viewBox="0 0 12 12" className="size-2.5" fill="none" aria-hidden>
              <path d="M2.5 6.2 4.8 8.5 9.5 3.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : null}
        </span>
      ) : null}
      {value ? (
        <span className="flex shrink-0 items-center gap-1 text-sm text-muted">
          <span className="max-w-28 truncate">{value}</span>
          <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={1.5} />
        </span>
      ) : null}
    </button>
  );
}

function PresentationSettings({
  autoNext,
  voiceOn,
  voiceRate,
  speaking,
  onAutoNext,
  onVoiceOn,
  onVoiceRate,
  onPlay,
}: {
  autoNext: boolean;
  voiceOn: boolean;
  voiceRate: VoiceRateId;
  speaking: boolean;
  onAutoNext: (value: boolean) => void;
  onVoiceOn: (value: boolean) => void;
  onVoiceRate: (value: VoiceRateId) => void;
  onPlay: () => void;
}) {
  const { resolvedTheme, setTheme } = useTheme();
  const themeLabel = resolvedTheme === 'dark' ? 'Dark' : 'Light';
  const rateLabel = VOICE_RATES.find((item) => item.id === voiceRate)?.label ?? 'Natural';

  const cycleRate = () => {
    const index = VOICE_RATES.findIndex((item) => item.id === voiceRate);
    const next = VOICE_RATES[(index + 1) % VOICE_RATES.length];
    if (next) onVoiceRate(next.id);
  };

  return (
    <div className="flex flex-col gap-1">
      <SettingRow
        icon={PaintBoardIcon}
        label="Appearance"
        value={themeLabel}
        onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
      />

      <div className="my-1 border-t border-border" />

      <SettingRow
        icon={FastForwardIcon}
        label="Automatic next"
        checked={autoNext}
        onClick={() => onAutoNext(!autoNext)}
      />
      <SettingRow
        icon={VolumeHighIcon}
        label="Read each slide aloud"
        checked={voiceOn}
        onClick={() => onVoiceOn(!voiceOn)}
      />

      <div className="my-1 border-t border-border" />

      <SettingRow
        icon={DashboardSpeedIcon}
        label="Speed"
        value={rateLabel}
        onClick={cycleRate}
      />
      <SettingRow
        icon={speaking ? PauseIcon : PlayIcon}
        label={speaking ? 'Stop this slide' : 'Play this slide'}
        disabled={!voiceOn}
        onClick={onPlay}
      />
    </div>
  );
}

function slideKey(payload: DeckPayload) {
  return `qhrt-deck-slide:${payload.module.slug}:${payload.lesson.position}`;
}

function readSavedSlide(payload: DeckPayload): number {
  try {
    const saved = Number(localStorage.getItem(slideKey(payload)));
    if (Number.isInteger(saved) && saved > 0 && saved < payload.lesson.steps.length) return saved;
  } catch {}
  return 0;
}

function writeSavedSlide(payload: DeckPayload, index: number | null) {
  try {
    if (index == null || index <= 0) localStorage.removeItem(slideKey(payload));
    else localStorage.setItem(slideKey(payload), String(index));
  } catch {}
}

export default function PresentationDeck({ payload }: { payload: DeckPayload }) {
  const router = useRouter();
  const { session } = useSession();
  const [index, setIndex] = useState(() => readSavedSlide(payload));
  const [voiceOn, setVoiceOn] = useState(true);
  const [autoNext, setAutoNext] = useState(false);
  const [voiceRate, setVoiceRate] = useState<VoiceRateId>('natural');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const setPlayback = useCallback((value: boolean) => {
    pausedRef.current = value;
    setPaused(value);
  }, []);
  const [full, setFull] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [preview, setPreview] = useState(false);
  useEffect(() => {
    setPreview(new URLSearchParams(window.location.search).get('preview') === '1');
  }, []);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const playToken = useRef(0);
  const unlockRef = useRef<(() => void) | null>(null);

  const clearUnlock = useCallback(() => {
    const unlock = unlockRef.current;
    if (!unlock || typeof window === 'undefined') return;
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
    unlockRef.current = null;
  }, []);

  const steps = payload.lesson.steps;
  const step = steps[index];
  const last = steps.length > 0 && index === steps.length - 1;

  const stopVoice = useCallback(() => {
    playToken.current += 1;
    clearUnlock();
    if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setSpeaking(false);
  }, [clearUnlock]);

  const playSlide = useCallback(
    async (slideIndex: number) => {
      if (!voiceOn) return;
      const slide = steps[slideIndex];
      if (!slide) return;
      const token = playToken.current + 1;
      playToken.current = token;
      const spoken = speechFromSlide(slide);
      if (!spoken) return;
      const rate = VOICE_RATES.find((item) => item.id === voiceRate)?.rate ?? 0.95;

      setSpeaking(true);
      setVoiceNote(null);
      const finishSlide = () => {
        if (playToken.current !== token) return;
        setSpeaking(false);
        if (autoNext && slideIndex < steps.length - 1) setIndex(slideIndex + 1);
      };
      try {
        const params = new URLSearchParams({ slide: String(slideIndex) });
        if (voiceRate === 'slower') params.set('pace', 'slow');
        const res = await fetch(
          `/api/modules/${encodeURIComponent(payload.module.slug)}/${payload.lesson.position}/voice?${params}`,
          { credentials: 'same-origin' }
        );
        if (playToken.current !== token) return;
        if (res.status === 200) {
          const blob = await res.blob();
          if (playToken.current !== token) return;
          if (blob.size > 0) {
            if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
            const url = URL.createObjectURL(blob);
            objectUrlRef.current = url;
            const audio = audioRef.current ?? new Audio();
            audioRef.current = audio;
            audio.src = url;
            audio.playbackRate = rate;
            audio.onended = finishSlide;
            if (pausedRef.current) return;
            try {
              await audio.play();
            } catch {
              clearUnlock();
              const unlock = () => {
                clearUnlock();
                if (playToken.current !== token) return;
                void audio.play().catch(() => undefined);
              };
              unlockRef.current = unlock;
              window.addEventListener('pointerdown', unlock);
              window.addEventListener('keydown', unlock);
            }
            return;
          }
        }
        if (res.status === 204) {
          speakInBrowser(spoken, rate, finishSlide);
          if (pausedRef.current) window.speechSynthesis?.pause();
          return;
        }
      } catch {
        // Keep the selected ElevenLabs voice; do not swap in the computer voice.
      }
      if (playToken.current !== token) return;
      setSpeaking(false);
      setVoiceNote('The selected voice could not play on this slide.');
    },
    [autoNext, clearUnlock, payload.lesson.position, payload.module.slug, steps, voiceOn, voiceRate]
  );

  useEffect(() => {
    if (!autoNext || voiceOn || last || paused) return;
    const timer = window.setTimeout(() => {
      setIndex((value) => Math.min(steps.length - 1, value + 1));
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [autoNext, index, last, paused, steps.length, voiceOn]);

  useEffect(() => {
    writeSavedSlide(payload, index);
  }, [index, payload]);

  useEffect(() => {
    if (voiceOn) void playSlide(index);
    else stopVoice();
    return () => stopVoice();
  }, [index, playSlide, stopVoice, voiceOn]);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) audio.playbackRate = VOICE_RATES.find((item) => item.id === voiceRate)?.rate ?? 0.95;
  }, [voiceRate]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (event.key === 'ArrowRight' || event.key === 'PageDown') {
        event.preventDefault();
        if (last) return;
        setPlayback(false);
        setIndex((value) => Math.min(steps.length - 1, value + 1));
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault();
        setPlayback(false);
        setIndex((value) => Math.max(0, value - 1));
      } else if (event.key === 'm' || event.key === 'M') {
        event.preventDefault();
        setPlayback(false);
        setVoiceOn((value) => !value);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [last, setPlayback, steps.length]);

  const finish = async () => {
    if (finishing) return;
    stopVoice();
    setFinishing(true);
    setSaveError(null);
    try {
      const res = await fetch(
        `/api/modules/${encodeURIComponent(payload.module.slug)}/${payload.lesson.position}`,
        { method: 'POST' }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(typeof data.error === 'string' ? data.error : 'Could not save this lesson.');
      }
      writeSavedSlide(payload, null);
      const userId = session?.user?.id;
      if (userId && payload.module.slug === 'qhrt-foundation' && payload.lesson.position === 1) {
        writeStartingOutDone(userId);
      }
      const handsOff = steps[steps.length - 1]?.key === 'selected-theme' || steps[steps.length - 1]?.key === 'guided-reflection';
      router.push(handsOff ? `/modules/${payload.module.slug}/themes` : `/modules/${payload.module.slug}`);
    } catch (err) {
      setFinishing(false);
      setSaveError(err instanceof Error ? err.message : 'Could not save this lesson.');
    }
  };

  const go = (next: number) => {
    stopVoice();
    setPlayback(false);
    setIndex(next);
  };

  const togglePause = () => {
    const audio = audioRef.current;
    const usingAudio = Boolean(audio?.getAttribute('src'));
    if (paused) {
      setPlayback(false);
      if (usingAudio) void audio?.play().catch(() => {});
      else window.speechSynthesis?.resume();
    } else {
      setPlayback(true);
      if (usingAudio) audio?.pause();
      else window.speechSynthesis?.pause();
    }
  };

  useEffect(() => {
    const onChange = () => {
      if (document.fullscreenElement == null) setFull(false);
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    if (!full) return;
    const node = stageRef.current;
    if (node && document.fullscreenElement !== node) {
      void node.requestFullscreen().catch(() => {});
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || document.fullscreenElement) return;
      setFull(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [full]);

  const exitFull = async () => {
    setFull(false);
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // The overlay closes either way.
      }
    }
  };

  const progress = (
    <ProgressNav
      items={steps.map((item, itemIndex) => ({
        id: String(itemIndex),
        index: String(itemIndex + 1),
        label: item.title,
        status: itemIndex < index ? 'complete' : itemIndex === index ? 'current' : 'upcoming',
      }))}
      onSelect={(id) => {
        const next = Number(id);
        if (next >= 0 && next < steps.length) go(next);
      }}
    />
  );

  const slideProgress = (
    <div
      role="progressbar"
      aria-label="Slide progress"
      aria-valuemin={1}
      aria-valuemax={steps.length}
      aria-valuenow={index + 1}
      className="flex items-center gap-2"
    >
      <span className="h-1.5 w-24 overflow-hidden rounded-full bg-default/60 sm:w-32">
        <span
          className="block h-full rounded-full bg-primary transition-[width] duration-300"
          style={{ width: `${((index + 1) / Math.max(1, steps.length)) * 100}%` }}
        />
      </span>
      <span className="text-xs tabular-nums text-muted">
        {index + 1} / {steps.length}
      </span>
    </div>
  );

  const navActions = (
    <FocusNav
      leaveHref={`/modules/${payload.module.slug}`}
      onBack={index > 0 ? () => go(index - 1) : undefined}
      primary={
        <FocusPrimary
          iconOnly
          label={last ? (step?.key === 'selected-theme' ? 'Choose a perspective' : 'Continue') : 'Next'}
          isPending={last && finishing}
          isDisabled={last && finishing}
          onPress={() => {
            if (last) void finish();
            else go(index + 1);
          }}
        />
      }
    />
  );

  if (!step) {
    return (
      <FocusSessionLayout showTheme={false} progress={progress} progressLabel="Module">
        <FocusContentSkeleton />
      </FocusSessionLayout>
    );
  }

  return (
    <div ref={stageRef} className={full ? 'fixed inset-0 z-[80] h-screen w-screen' : 'contents'}>
    <FocusSessionLayout
      wide
      immersive={full}
      showTheme={false}
      progressLabel={`${payload.module.title} · Chapter ${payload.lesson.position}`}
      subtitle={preview ? 'Draft preview. Members cannot open this until it is published.' : undefined}
      progress={progress}
      toolbarStart={full ? slideProgress : null}
      toolbarEnd={full ? navActions : null}
      leadingActions={
        <div className="flex flex-wrap items-center gap-2">
          {voiceOn || autoNext ? (
            <FocusIconButton
              label={paused ? 'Continue' : 'Pause'}
              icon={paused ? PlayIcon : PauseIcon}
              onPress={togglePause}
            />
          ) : null}
          <FocusIconButton
            label={full ? 'Exit full screen' : 'Full screen'}
            icon={full ? CollapseIcon : FullScreenIcon}
            onPress={() => (full ? void exitFull() : setFull(true))}
          />
          <FocusIconButton label="Settings" icon={Settings01Icon} onPress={() => setSettingsOpen(true)} />
        </div>
      }
      actions={full ? null : navActions}
    >
      <div className={`flex flex-col justify-center ${full ? 'w-full' : 'min-h-[22rem] gap-6'}`}>
        {saveError ? <Typography type="body-sm">{saveError}</Typography> : null}
        {voiceNote ? (
          <Typography type="body-sm" color="muted">
            {voiceNote}
          </Typography>
        ) : null}
        {(step.blocks?.length ?? 0) > 0 ? (
          <div className="flex flex-col gap-3">
            {full ? null : <div className="flex justify-end">{slideProgress}</div>}
            <SlideStage
              background={step.background}
              blocks={step.blocks ?? []}
              flush={(step.blocks ?? []).some((block) => block.type === 'image' && block.w >= 900 && block.h >= 500)}
            />
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3">
              <Typography type="body-xs" color="muted">
                {step.section || 'Presentation'}
              </Typography>
              {full ? null : slideProgress}
            </div>
            <Typography type="h1" weight="normal">
              {step.title}
            </Typography>
            {step.paragraphs.map((paragraph) => (
              <Typography key={paragraph} type="body" color="muted">
                {paragraph}
              </Typography>
            ))}
            {step.points.length > 0 ? (
              <ul className="flex list-disc flex-col gap-2 pl-5">
                {step.points.map((point) => (
                  <li key={point}>
                    <Typography type="body">{point}</Typography>
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        )}
      </div>
      <Modal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} title="Settings" size="sm">
        <PresentationSettings
          autoNext={autoNext}
          voiceOn={voiceOn}
          voiceRate={voiceRate}
          speaking={speaking}
          onAutoNext={setAutoNext}
          onVoiceOn={(value) => {
            setPlayback(false);
            setVoiceOn(value);
          }}
          onVoiceRate={setVoiceRate}
          onPlay={() => {
            if (speaking) stopVoice();
            else void playSlide(index);
          }}
        />
      </Modal>
    </FocusSessionLayout>
    </div>
  );
}
