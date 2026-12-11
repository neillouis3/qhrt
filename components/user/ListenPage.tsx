'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowDown01Icon,
  BookOpen01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  HeadphonesIcon,
  LockIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PreviousIcon,
} from '@hugeicons/core-free-icons';
import UserPageShell from '@/components/layout/UserPageShell';
import { BadgeMedallion } from '@/components/user/AchievementBadge';
import { packagesPath } from '@/lib/billing/catalog';
import { pickBrowserVoice } from '@/lib/browserSpeech';
import type { ModuleBadge } from '@/lib/moduleBadges';
import type { ListenModule } from '@/app/api/listen/route';

type Position = { m: number; c: number; s: number };
type Status = 'idle' | 'loading' | 'playing' | 'paused' | 'done';

const RATES = [0.85, 1, 1.15, 1.3];

function nextPosition(modules: ListenModule[], pos: Position): Position | null {
  const chapter = modules[pos.m]?.chapters[pos.c];
  if (chapter && pos.s + 1 < chapter.segments.length) return { ...pos, s: pos.s + 1 };
  for (let m = pos.m, c = pos.c + 1; m < modules.length; m += 1, c = 0) {
    const item = modules[m];
    if (!item || item.locked) continue;
    for (; c < item.chapters.length; c += 1) {
      if ((item.chapters[c]?.segments.length ?? 0) > 0) return { m, c, s: 0 };
    }
  }
  return null;
}

function previousChapter(modules: ListenModule[], pos: Position): Position | null {
  for (let m = pos.m, c = pos.c - 1; m >= 0; m -= 1) {
    const item = modules[m];
    if (!item) continue;
    if (c < 0) c = item.chapters.length - 1;
    if (!item.locked) {
      for (; c >= 0; c -= 1) {
        if ((item.chapters[c]?.segments.length ?? 0) > 0) return { m, c, s: 0 };
      }
    }
    c = -1;
  }
  return null;
}

function totalMinutes(module: ListenModule) {
  return module.chapters.reduce((sum, chapter) => sum + chapter.minutes, 0);
}

type PlayerState = { pos: Position | null; status: Status; rate: number; error: string };

/** Reads chapters part by part, then rolls into the next chapter and module until stopped. */
class ListenPlayer {
  private modules: ListenModule[] = [];
  private run = 0;
  private mode: 'audio' | 'speech' = 'audio';
  private audio: HTMLAudioElement | null = null;
  private gapTimer: number | undefined;
  private cache = new Map<string, Promise<string | null>>();
  private state: PlayerState = { pos: null, status: 'idle', rate: 1, error: '' };

  constructor(private onChange: (state: PlayerState) => void) {}

  setModules(modules: ListenModule[]) {
    this.modules = modules;
  }

  private set(patch: Partial<PlayerState>) {
    this.state = { ...this.state, ...patch };
    this.onChange(this.state);
  }

  private audioFor(p: Position): Promise<string | null> {
    const item = this.modules[p.m];
    const chapter = item?.chapters[p.c];
    if (!item || !chapter) return Promise.resolve(null);
    const key = `${item.slug}:${chapter.position}:${p.s}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const params = new URLSearchParams({ slug: item.slug, position: String(chapter.position), index: String(p.s) });
    const request = fetch(`/api/listen/voice?${params}`)
      .then(async (res) => (res.status === 200 ? URL.createObjectURL(await res.blob()) : null))
      .catch(() => null);
    this.cache.set(key, request);
    return request;
  }

  private stopOutput() {
    window.clearTimeout(this.gapTimer);
    this.audio?.pause();
    if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
  }

  async play(p: Position) {
    const run = ++this.run;
    this.stopOutput();
    this.set({ pos: p, status: 'loading', error: '' });

    const text = this.modules[p.m]?.chapters[p.c]?.segments[p.s];
    if (!text) return;

    const src = await this.audioFor(p);
    if (run !== this.run) return;
    const upcoming = nextPosition(this.modules, p);
    if (upcoming) void this.audioFor(upcoming);

    const advance = () => {
      if (run !== this.run) return;
      const next = nextPosition(this.modules, p);
      if (!next) {
        this.set({ status: 'done' });
        return;
      }
      const gap = next.c !== p.c || next.m !== p.m ? 2500 : 1100;
      this.set({ pos: next });
      this.gapTimer = window.setTimeout(() => {
        if (run === this.run) void this.play(next);
      }, gap);
    };

    if (src) {
      this.mode = 'audio';
      const audio = this.audio ?? new Audio();
      this.audio = audio;
      audio.src = src;
      audio.playbackRate = this.state.rate;
      audio.onended = advance;
      audio.onerror = advance;
      try {
        await audio.play();
        if (run === this.run) this.set({ status: 'playing' });
        return;
      } catch {
        if (run !== this.run) return;
      }
    }

    this.mode = 'speech';
    const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
    if (!synth) {
      this.set({ status: 'idle', error: 'Your browser can’t read aloud. Try Chrome, Edge or Safari.' });
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = this.state.rate;
    const voice = pickBrowserVoice(synth.getVoices());
    if (voice) utterance.voice = voice;
    utterance.onend = advance;
    utterance.onerror = (event) => {
      if (event.error !== 'interrupted' && event.error !== 'canceled') advance();
    };
    synth.speak(utterance);
    this.set({ status: 'playing' });
  }

  toggle() {
    const { pos, status } = this.state;
    if (!pos) {
      const first = nextPosition(this.modules, { m: 0, c: -1, s: 0 });
      if (first) void this.play(first);
      return;
    }
    if (status === 'playing' || status === 'loading') {
      if (this.mode === 'audio' && status === 'playing' && this.audio && !this.audio.ended) {
        this.audio?.pause();
      } else {
        this.run += 1;
        this.stopOutput();
      }
      this.set({ status: 'paused' });
      return;
    }
    if (status === 'paused' && this.mode === 'audio' && this.audio?.src) {
      void this.audio.play();
      this.set({ status: 'playing' });
      return;
    }
    void this.play(status === 'done' ? { ...pos, s: 0 } : pos);
  }

  skip(direction: 1 | -1) {
    const { pos } = this.state;
    if (!pos) return;
    if (direction === 1) {
      const next = nextPosition(this.modules, { ...pos, s: Number.MAX_SAFE_INTEGER });
      if (next) void this.play(next);
      return;
    }
    if (pos.s > 0) {
      void this.play({ ...pos, s: 0 });
      return;
    }
    void this.play(previousChapter(this.modules, pos) ?? { ...pos, s: 0 });
  }

  cycleRate() {
    const rate = RATES[(RATES.indexOf(this.state.rate) + 1) % RATES.length] ?? 1;
    if (this.audio) this.audio.playbackRate = rate;
    this.set({ rate });
  }

  dispose() {
    this.run += 1;
    this.stopOutput();
    for (const request of this.cache.values()) {
      void request.then((url) => url && URL.revokeObjectURL(url));
    }
    this.cache.clear();
  }
}

export default function ListenPage() {
  const [modules, setModules] = useState<ListenModule[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [player, setPlayer] = useState<PlayerState>({ pos: null, status: 'idle', rate: 1, error: '' });
  const [engine] = useState(() => new ListenPlayer(setPlayer));
  const { pos, status, rate } = player;
  const error = loadError || player.error;

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/listen', { signal: controller.signal, cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not load modules.');
        const list = (data.modules ?? []) as ListenModule[];
        engine.setModules(list);
        setModules(list);
        setExpanded(list.find((item) => !item.locked)?.slug ?? null);
      })
      .catch((err) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        setLoadError(err instanceof Error ? err.message : 'Could not load modules.');
      });
    return () => {
      controller.abort();
      engine.dispose();
    };
  }, [engine]);

  const play = (p: Position) => void engine.play(p);
  const togglePlay = () => engine.toggle();
  const skipChapter = (direction: 1 | -1) => engine.skip(direction);
  const changeRate = () => engine.cycleRate();

  const current = pos && modules ? modules[pos.m] : null;
  const chapter = current && pos ? current.chapters[pos.c] : null;
  const text = chapter && pos ? chapter.segments[pos.s] : '';
  const playingNow = status === 'playing' || status === 'loading';

  return (
    <UserPageShell wide="75">
      <div className="flex flex-col gap-10">
        <header className="flex flex-col gap-2">
          <Typography type="h3" weight="normal">
            Listen
          </Typography>
          <Typography type="body-sm" color="muted" className="max-w-xl">
            Pick a module or a chapter and it will be read to you, carrying on into the next chapter until you
            stop. Good for a walk, a commute, or winding down.
          </Typography>
        </header>

        {error ? <p className="text-sm text-danger">{error}</p> : null}

        {!modules ? (
          <div className="h-64 animate-pulse rounded-3xl bg-default/30" />
        ) : modules.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-3xl bg-default/25 px-6 py-16 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-background text-muted">
              <HugeiconsIcon icon={HeadphonesIcon} size={22} strokeWidth={1.5} />
            </span>
            <p className="max-w-sm text-sm text-muted">
              No modules are ready to listen to yet. When the team adds audio support to a module, it will
              show up here.
            </p>
          </div>
        ) : (
          <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <section className="order-2 flex min-w-0 flex-col gap-3 lg:order-1">
              {modules.map((module, m) => {
                const open = expanded === module.slug;
                const isCurrent = pos?.m === m;
                return (
                  <div
                    key={module.slug}
                    className={`rounded-3xl transition-colors duration-300 ${open ? 'bg-default/25' : 'hover:bg-default/15'}`}
                  >
                    <div className="flex items-center gap-4 p-4">
                      <button
                        type="button"
                        onClick={() => setExpanded(open ? null : module.slug)}
                        aria-expanded={open}
                        className="flex min-w-0 flex-1 items-center gap-4 text-left"
                      >
                        <BadgeMedallion
                          title={module.title}
                          badge={module.badge as ModuleBadge}
                          className="size-12"
                          iconSize={20}
                          muted={module.locked}
                        />
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className={`truncate text-sm ${module.locked ? 'text-muted' : 'font-medium'}`}>
                            {module.title}
                          </span>
                          <span className="flex items-center gap-3 text-xs text-muted">
                            <span className="flex items-center gap-1">
                              <HugeiconsIcon icon={BookOpen01Icon} size={13} strokeWidth={1.75} />
                              {module.chapters.length} {module.chapters.length === 1 ? 'chapter' : 'chapters'}
                            </span>
                            <span className="flex items-center gap-1">
                              <HugeiconsIcon icon={Clock01Icon} size={13} strokeWidth={1.75} />
                              {totalMinutes(module)} min
                            </span>
                            {isCurrent && playingNow ? (
                              <span className="flex items-center gap-1.5 rounded-full bg-brand/10 px-2 py-0.5 font-medium text-brand">
                                <Equalizer />
                                Playing
                              </span>
                            ) : null}
                          </span>
                        </span>
                        <HugeiconsIcon
                          icon={ArrowDown01Icon}
                          size={16}
                          strokeWidth={1.75}
                          className={`shrink-0 text-muted transition-transform duration-300 ${open ? 'rotate-180' : ''}`}
                        />
                      </button>
                      {module.locked ? (
                        <Link
                          href={packagesPath(module.slug)}
                          className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-muted transition-colors hover:bg-default/40 hover:text-foreground"
                        >
                          <HugeiconsIcon icon={LockIcon} size={13} strokeWidth={1.75} />
                          Unlock
                        </Link>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Play ${module.title}`}
                          onClick={() => {
                            const first = nextPosition(modules, { m, c: -1, s: 0 });
                            if (first) play(first);
                            setExpanded(module.slug);
                          }}
                          className="grid size-10 shrink-0 place-items-center rounded-full bg-foreground text-background transition-transform duration-200 hover:scale-105"
                        >
                          <HugeiconsIcon icon={PlayIcon} size={16} strokeWidth={2} />
                        </button>
                      )}
                    </div>

                    <div
                      className={`grid transition-[grid-template-rows] duration-300 ease-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
                    >
                      <ol className="flex min-h-0 flex-col overflow-hidden px-2">
                        {module.chapters.map((item, c) => {
                          const active = pos?.m === m && pos?.c === c;
                          return (
                            <li key={item.position} className="last:pb-2">
                              <button
                                type="button"
                                disabled={module.locked}
                                onClick={() => play({ m, c, s: 0 })}
                                className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors ${
                                  active ? 'bg-background' : module.locked ? '' : 'hover:bg-background/60'
                                }`}
                              >
                                <span className="grid size-7 shrink-0 place-items-center text-xs tabular-nums text-muted">
                                  {active && playingNow ? <Equalizer /> : c + 1}
                                </span>
                                <span className={`min-w-0 flex-1 truncate text-sm ${active ? 'font-medium' : ''}`}>
                                  {item.title}
                                </span>
                                {item.completedAt ? (
                                  <HugeiconsIcon
                                    icon={CheckmarkCircle02Icon}
                                    size={14}
                                    strokeWidth={1.75}
                                    className="shrink-0 text-brand"
                                    aria-label="Finished"
                                  />
                                ) : null}
                                <span className="w-12 shrink-0 text-right text-xs text-muted tabular-nums">
                                  {item.minutes} min
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ol>
                    </div>
                  </div>
                );
              })}
            </section>

            <aside className="order-1 flex flex-col gap-5 rounded-3xl border border-border p-5 lg:sticky lg:top-24 lg:order-2">
              {current && chapter && pos ? (
                <>
                  <div className="flex items-center gap-3">
                    <BadgeMedallion
                      title={current.title}
                      badge={current.badge as ModuleBadge}
                      className="size-12"
                      iconSize={20}
                    />
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate text-xs text-muted">{current.title}</span>
                      <span className="truncate text-sm font-medium">{chapter.title}</span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex gap-1" aria-hidden>
                      {chapter.segments.map((_, index) => (
                        <span
                          key={index}
                          className={`h-1 flex-1 rounded-full transition-colors duration-500 ${
                            index < pos.s ? 'bg-brand' : index === pos.s ? 'bg-brand/50' : 'bg-default/60'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] text-muted tabular-nums">
                      Part {pos.s + 1} of {chapter.segments.length}
                    </span>
                  </div>

                  <p
                    key={`${pos.m}-${pos.c}-${pos.s}`}
                    className="help-message-in max-h-48 overflow-y-auto text-sm leading-relaxed text-foreground/80"
                  >
                    {text}
                  </p>
                </>
              ) : (
                <div className="flex flex-col items-center gap-3 py-6 text-center">
                  <span className="grid size-12 place-items-center rounded-full bg-default/40 text-muted">
                    <HugeiconsIcon icon={HeadphonesIcon} size={22} strokeWidth={1.5} />
                  </span>
                  <p className="text-sm text-muted">Nothing playing. Press play to start from the top.</p>
                </div>
              )}

              {status === 'done' ? (
                <p className="text-center text-xs text-muted">That’s everything for now. Nicely done.</p>
              ) : null}

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={changeRate}
                  aria-label="Playback speed"
                  className="w-12 rounded-full py-1 text-xs tabular-nums text-muted transition-colors hover:bg-default/40 hover:text-foreground"
                >
                  {rate}×
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => skipChapter(-1)}
                    disabled={!pos}
                    aria-label="Previous chapter"
                    className="grid size-10 place-items-center rounded-full text-foreground transition-colors hover:bg-default/40 disabled:opacity-30"
                  >
                    <HugeiconsIcon icon={PreviousIcon} size={18} strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={playingNow ? 'Pause' : 'Play'}
                    className="grid size-14 place-items-center rounded-full bg-foreground text-background transition-transform duration-200 hover:scale-105"
                  >
                    {status === 'loading' ? (
                      <span className="size-5 animate-spin rounded-full border-2 border-background/30 border-t-background" />
                    ) : (
                      <HugeiconsIcon icon={playingNow ? PauseIcon : PlayIcon} size={22} strokeWidth={2} />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => skipChapter(1)}
                    disabled={!pos}
                    aria-label="Next chapter"
                    className="grid size-10 place-items-center rounded-full text-foreground transition-colors hover:bg-default/40 disabled:opacity-30"
                  >
                    <HugeiconsIcon icon={NextIcon} size={18} strokeWidth={1.75} />
                  </button>
                </div>
                <span className="w-12" aria-hidden />
              </div>
            </aside>
          </div>
        )}
      </div>
    </UserPageShell>
  );
}

function Equalizer() {
  return (
    <span className="flex h-3 items-end gap-[2px]" aria-hidden>
      {[0, 200, 400].map((delay) => (
        <span
          key={delay}
          className="w-[3px] animate-pulse rounded-full bg-brand"
          style={{ height: `${60 + (delay / 200) * 20}%`, animationDelay: `${delay}ms` }}
        />
      ))}
    </span>
  );
}
