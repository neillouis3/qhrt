'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Typography, buttonVariants } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, ArrowRight01Icon, Clock01Icon, ReloadIcon, Tick02Icon } from '@hugeicons/core-free-icons';
import CoverWash from '@/components/ui/CoverWash';
import Modal from '@/components/ui/Modal';
import UserPageShell from '@/components/layout/UserPageShell';
import { BadgeMedallion } from '@/components/user/AchievementBadge';
import { certificateHref } from '@/lib/certificateHref';
import { moduleCover, modulePractices } from '@/lib/moduleCovers';
import { rememberPractice } from '@/lib/practices';
import { lessonKindLabel, minutesLabel, type LearningModule, type ModuleLesson } from '@/lib/modules';

const PATH_SLOTS = 4;

type PathItem = {
  position: number;
  title: string;
  subtitle: string | null;
  kindLabel: string | null;
  minutes?: number;
  href?: string;
  action?: string;
  ready: boolean;
  completed: boolean;
};

function subtitleLines(text: string | null): string[] {
  return (text ?? '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function kindLabel(kind: ModuleLesson['kind']) {
  return lessonKindLabel(kind);
}

function pathFromModule(module: LearningModule): PathItem[] {
  const items: PathItem[] = module.lessons.map((lesson) => ({
    position: lesson.position,
    title: lesson.title,
    subtitle: lesson.description,
    kindLabel: kindLabel(lesson.kind),
    minutes: lesson.minutes,
    href: lesson.href,
    action: lesson.completedAt ? 'Review' : lesson.kind === 'assessment' ? 'Go' : 'Start',
    ready: true,
    completed: Boolean(lesson.completedAt),
  }));
  const extras = module.lessons.some((lesson) => lesson.href.endsWith('/themes'))
    ? 0
    : Math.max(0, PATH_SLOTS - items.length);
  for (let index = 0; index < extras; index += 1) {
    items.push({
      position: items.length + 1,
      title: 'Coming soon',
      subtitle: null,
      kindLabel: null,
      ready: false,
      completed: false,
    });
  }
  return items.map((item, index) => ({ ...item, position: index + 1 }));
}

function StepMarker({ item, upNext }: { item: PathItem; upNext: boolean }) {
  if (item.completed) {
    return (
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-white">
        <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2} />
      </span>
    );
  }
  return (
    <span
      className={`grid size-8 shrink-0 place-items-center rounded-full text-sm tabular-nums ${
        upNext ? 'bg-foreground text-background' : 'bg-default/50 text-muted'
      }`}
    >
      {item.position}
    </span>
  );
}

function ChapterRow({ item, upNext }: { item: PathItem; upNext: boolean }) {
  const subtitle = subtitleLines(item.subtitle).join(' ');

  const content = (
    <>
      <StepMarker item={item} upNext={upNext} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5" title={subtitle || undefined}>
        <span className="sr-only">
          {`Chapter ${item.position}${item.completed ? ', completed' : upNext ? ', up next' : item.ready ? '' : ', not released yet'}: `}
        </span>
        <span className={`truncate text-sm font-medium ${item.ready ? '' : 'text-muted'}`}>{item.title}</span>
        {subtitle ? <span className="truncate text-sm text-muted">{subtitle}</span> : null}
      </div>
      {item.minutes ? (
        <span
          className="hidden shrink-0 items-center gap-1 text-xs text-muted tabular-nums sm:flex"
          title={item.kindLabel ?? undefined}
        >
          <HugeiconsIcon icon={Clock01Icon} size={13} strokeWidth={1.5} />
          {minutesLabel(item.minutes)}
        </span>
      ) : null}
      <span className="flex w-20 shrink-0 justify-end">
        {!item.ready ? (
          <span className="text-xs text-muted">Soon</span>
        ) : item.href && item.action ? (
          upNext ? (
            <span className={buttonVariants({ size: 'sm', variant: 'primary' })}>{item.action}</span>
          ) : (
            <span className="flex items-center gap-1 text-sm text-muted transition-colors group-hover:text-foreground">
              {item.action}
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                size={16}
                strokeWidth={1.5}
                className="transition-transform group-hover:translate-x-0.5"
              />
            </span>
          )
        ) : null}
      </span>
    </>
  );

  const rowClass = `group flex items-center gap-4 rounded-2xl px-4 py-3 transition-colors ${
    upNext ? 'bg-default/30' : ''
  }`;

  return (
    <li>
      {item.href ? (
        <Link href={item.href} className={`${rowClass} ${upNext ? 'hover:bg-default/45' : 'hover:bg-default/30'}`}>
          {content}
        </Link>
      ) : (
        <div className={`${rowClass} opacity-60`}>{content}</div>
      )}
    </li>
  );
}

function moduleProgress(module: LearningModule) {
  const total = module.lessons.length;
  const done = module.lessons.filter((lesson) => lesson.completedAt).length;
  return { total, done };
}

function pickNextModule(modules: LearningModule[], currentSlug: string): LearningModule | null {
  const candidates = modules.filter((module) => module.slug !== currentSlug && module.lessons.length > 0);
  const unfinished = (module: LearningModule) => {
    const { total, done } = moduleProgress(module);
    return done < total;
  };
  const byOrder = (a: LearningModule, b: LearningModule) =>
    moduleProgress(b).done - moduleProgress(a).done || a.displayOrder - b.displayOrder;
  const open = candidates.filter((module) => module.access !== 'locked' && unfinished(module)).sort(byOrder);
  if (open[0]) return open[0];
  const locked = candidates.filter((module) => module.access === 'locked').sort(byOrder);
  return locked[0] ?? null;
}

function NextModuleRow({ module }: { module: LearningModule }) {
  const cover = moduleCover(module.slug);
  const { total, done } = moduleProgress(module);
  const locked = module.access === 'locked';
  const action = locked ? 'Unlock' : done > 0 ? 'Continue' : 'Start';
  return (
    <section className="mt-10 flex flex-col gap-3">
      <Typography type="h5" weight="normal">
        Up next
      </Typography>
      <Link
        href={`/modules/${module.slug}`}
        className="group -mx-4 flex items-center gap-4 rounded-2xl px-4 py-3 transition-colors hover:bg-default/30"
      >
        <span
          className="relative grid h-20 w-28 shrink-0 place-items-center overflow-hidden rounded-xl"
          style={cover ? { backgroundColor: cover.background } : undefined}
        >
          {cover ? (
            <Image
              src={cover.src}
              alt=""
              width={cover.width}
              height={cover.height}
              unoptimized
              className="h-16 w-24 object-contain"
            />
          ) : (
            <CoverWash seed={module.slug} fill />
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-sm font-medium">{module.title}</span>
          {module.description ? <span className="line-clamp-1 text-sm text-muted">{module.description}</span> : null}
          <span className="text-xs text-muted tabular-nums">
            {done > 0 ? `${done} of ${total} chapters done` : `${total} ${total === 1 ? 'chapter' : 'chapters'}`}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1 text-sm text-muted transition-colors group-hover:text-foreground">
          {action}
          <HugeiconsIcon
            icon={ArrowRight01Icon}
            size={16}
            strokeWidth={1.5}
            className="transition-transform group-hover:translate-x-0.5"
          />
        </span>
      </Link>
    </section>
  );
}

export default function ModuleDetailPage({ slug }: { slug: string }) {
  const router = useRouter();
  const [module, setModule] = useState<LearningModule | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [others, setOthers] = useState<LearningModule[]>([]);
  const [recordOpen, setRecordOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/modules/${encodeURIComponent(slug)}`, { signal: controller.signal })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.status === 403 && data.code === 'MODULE_LOCKED') {
          router.replace(
            typeof data.packagesPath === 'string' ? data.packagesPath : `/packages?module=${encodeURIComponent(slug)}`
          );
          return;
        }
        if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Could not load this module.');
        setModule(data.module as LearningModule);
      })
      .catch((err) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Could not load this module.');
      });
    return () => controller.abort();
  }, [router, slug]);

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/modules', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.modules)) setOthers(data.modules as LearningModule[]);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const path = useMemo(() => (module ? pathFromModule(module) : []), [module]);
  const next = path.find((item) => item.ready && !item.completed) ?? path.find((item) => item.ready);
  const openCount = path.filter((item) => item.ready).length;
  const completedCount = path.filter((item) => item.completed).length;
  const courseCompleted = openCount > 0 && completedCount === openCount;
  const totalMinutes = path.reduce((sum, item) => sum + (item.minutes ?? 0), 0);
  const minutesLeft = path.reduce((sum, item) => sum + (item.completed ? 0 : (item.minutes ?? 0)), 0);
  const percent = openCount > 0 ? Math.round((completedCount / openCount) * 100) : 0;
  const upNextPosition = next && !next.completed ? next.position : null;
  const cover = moduleCover(slug);
  const ctaLabel = next ? (next.completed ? 'Review' : completedCount > 0 ? 'Continue' : 'Start') : null;
  const completions = module?.completions ?? [];
  const firstHref = path.find((item) => item.ready && item.href)?.href;
  const practices = modulePractices(slug);
  const nextModule = pickNextModule(others, slug);

  return (
    <UserPageShell wide="75">
      <div className="flex flex-col gap-8">
        <Link
          href="/lessons"
          className="flex w-fit items-center gap-1 text-sm text-muted transition-colors hover:text-foreground"
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} size={16} strokeWidth={1.5} />
          Modules
        </Link>
        {error ? <Typography type="body-sm">{error}</Typography> : null}
        {module ? (
          <>
            <header
              className={`relative flex flex-col-reverse items-stretch overflow-hidden rounded-3xl md:min-h-60 md:flex-row md:items-center ${
                cover ? 'text-neutral-900' : ''
              }`}
              style={cover ? { backgroundColor: cover.background } : undefined}
            >
              {cover ? null : <CoverWash seed={module.slug} fill />}
              <div className="relative z-10 flex min-w-0 flex-1 flex-col items-start gap-5 p-6 sm:p-8">
                <div className="flex max-w-xl flex-col gap-2">
                  <Typography type="h3" weight="normal" className={`tracking-tight ${cover ? 'text-neutral-900' : ''}`}>
                    {module.title}
                  </Typography>
                  {module.description ? (
                    <Typography type="body-sm" className={cover ? 'text-neutral-600' : 'text-muted'}>
                      {module.description}
                    </Typography>
                  ) : null}
                </div>
                {courseCompleted && firstHref ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={firstHref} className={buttonVariants({ variant: 'primary' })}>
                      <HugeiconsIcon icon={ReloadIcon} size={16} strokeWidth={1.75} />
                      Retake module
                    </Link>
                    <a
                      href="#chapters"
                      className={`${buttonVariants({ variant: 'outline' })} ${
                        cover ? 'border-neutral-900/15 text-neutral-900 hover:bg-neutral-900/5' : ''
                      }`}
                    >
                      Review
                    </a>
                  </div>
                ) : next?.href && ctaLabel ? (
                  <Link href={next.href} className={`${buttonVariants({ variant: 'primary' })} w-fit`}>
                    {next.completed ? ctaLabel : `${ctaLabel} Chapter ${next.position}`}
                  </Link>
                ) : null}
              </div>
              {cover ? (
                <Image
                  src={cover.src}
                  alt=""
                  width={cover.width}
                  height={cover.height}
                  preload
                  unoptimized
                  className="mx-auto box-content h-36 w-56 shrink-0 object-contain px-6 pt-6 md:mx-0 md:h-44 md:w-64 md:px-8 md:py-8"
                />
              ) : null}
            </header>

            <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-12">
              <section id="chapters" className="flex min-w-0 scroll-mt-6 flex-col gap-3">
                <div className="flex items-baseline justify-between gap-4">
                  <Typography type="h5" weight="normal">
                    Chapters
                  </Typography>
                  <span className="text-sm text-muted tabular-nums">
                    {completedCount} of {openCount} complete
                  </span>
                </div>
                <ol className="-mx-4 flex flex-col gap-1">
                  {path.map((item) => (
                    <ChapterRow
                      key={item.ready ? `lesson-${item.position}` : `placeholder-${item.position}`}
                      item={item}
                      upNext={upNextPosition === item.position}
                    />
                  ))}
                </ol>

                {practices.length > 0 ? (
                  <section className="mt-10 flex flex-col gap-3">
                    <div className="flex items-baseline justify-between gap-4">
                      <Typography type="h5" weight="normal">
                        Try alongside
                      </Typography>
                      <Link href="/practice" className="text-sm text-muted transition-colors hover:text-foreground">
                        All practices
                      </Link>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      {practices.map((practice) => (
                        <Link
                          key={practice.id}
                          href={practice.href}
                          onClick={() => rememberPractice(practice.id)}
                          className="group flex flex-col gap-1.5 rounded-2xl bg-default/30 p-4 transition-colors hover:bg-default/50"
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium">{practice.title}</span>
                            <span className="flex items-center gap-1 text-xs text-muted tabular-nums">
                              <HugeiconsIcon icon={Clock01Icon} size={13} strokeWidth={1.5} />
                              {practice.minutes} min
                            </span>
                          </span>
                          <span className="line-clamp-2 text-sm text-muted">{practice.cue}</span>
                        </Link>
                      ))}
                    </div>
                  </section>
                ) : null}

                {nextModule ? <NextModuleRow module={nextModule} /> : null}
              </section>

              <aside className="flex flex-col gap-8 lg:sticky lg:top-6">
                <section className="flex flex-col gap-3">
                  <p className="text-sm font-medium">Your progress</p>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-medium tracking-tight tabular-nums">{percent}%</span>
                    <span className="text-sm text-muted">complete</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-foreground/10">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
                  </div>
                  <span className="text-sm text-muted">
                    {courseCompleted
                      ? 'You finished every chapter.'
                      : `${openCount - completedCount} of ${openCount} ${openCount === 1 ? 'chapter' : 'chapters'} left${
                          minutesLeft > 0 ? `, about ${minutesLabel(minutesLeft)}` : ''
                        }`}
                  </span>
                  {totalMinutes > 0 ? (
                    <span className="flex items-center gap-1.5 text-xs text-muted">
                      <HugeiconsIcon icon={Clock01Icon} size={13} strokeWidth={1.5} />
                      {`About ${minutesLabel(totalMinutes)} in total`}
                    </span>
                  ) : null}
                </section>

                <section className="flex flex-col gap-3">
                  <p className="text-sm font-medium">Times completed</p>
                  <div className="flex items-center gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-default/50 text-muted">
                      <HugeiconsIcon icon={ReloadIcon} size={18} strokeWidth={1.5} />
                    </span>
                    <div className="flex flex-col">
                      <span className="text-2xl font-medium tracking-tight tabular-nums">{completions.length}</span>
                      {completions.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setRecordOpen(true)}
                          className="w-fit text-start text-sm text-brand hover:opacity-70"
                        >
                          Show record
                        </button>
                      ) : (
                        <span className="text-xs text-muted">Finish every chapter to complete it</span>
                      )}
                    </div>
                  </div>
                </section>

                <section className="flex flex-col gap-3">
                  <p className="text-sm font-medium">Certificate</p>
                  <div className="flex items-center gap-4">
                    <BadgeMedallion
                      title={module.title}
                      badge={module.badge}
                      className="size-14"
                      iconSize={22}
                      muted={!courseCompleted}
                    />
                    <div className="flex min-w-0 flex-col gap-1">
                      <span className="text-sm">
                        {courseCompleted ? 'Earned' : 'Finish all chapters to earn it'}
                      </span>
                      {courseCompleted && module.certificateKey ? (
                        <Link
                          href={certificateHref(module.certificateKey)}
                          className="w-fit text-sm text-brand hover:opacity-70"
                        >
                          View certificate
                        </Link>
                      ) : (
                        <span className="text-xs text-muted tabular-nums">
                          {completedCount} of {openCount} done
                        </span>
                      )}
                    </div>
                  </div>
                </section>
              </aside>
            </div>
          </>
        ) : null}
      </div>

      <Modal isOpen={recordOpen} onClose={() => setRecordOpen(false)} title="Completion record" size="sm">
        <div className="flex flex-col gap-4">
          <Typography type="body-sm" color="muted">
            {module?.title} · {completions.length === 1 ? 'Completed once' : `Completed ${completions.length} times`}
          </Typography>
          <ol className="-mx-2 flex max-h-80 flex-col gap-1 overflow-y-auto">
            {completions.map((at, index) => {
              const number = completions.length - index;
              const date = new Date(at);
              return (
                <li key={`${at}-${index}`} className="flex items-center gap-3 rounded-xl px-2 py-2">
                  <span
                    className={`grid size-8 shrink-0 place-items-center rounded-full text-sm tabular-nums ${
                      index === 0 ? 'bg-brand text-white' : 'bg-default/50 text-muted'
                    }`}
                  >
                    {number}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-sm">
                      {date.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}
                    </span>
                    <span className="text-xs text-muted tabular-nums">
                      {date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                    </span>
                  </span>
                  <span className="text-xs text-muted">
                    {index === 0 ? 'Latest' : number === 1 ? 'First time' : null}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </Modal>
    </UserPageShell>
  );
}
