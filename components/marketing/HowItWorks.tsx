'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { PUBLIC_REVIEW } from '@/lib/marketing/programOutline';

export type HowItWorksCopy = {
  heading: string;
  intro: string;
  steps: { verb: string; text: string }[];
  reviewTitle: string;
  reviewText: string;
  modulesHeading: string;
  modulesIntro: string;
  modules: { title: string; chapters: { title: string; kicker: string; summary: string }[] }[];
};

function ModulePicker({ modules }: { modules: HowItWorksCopy['modules'] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeAt = Math.min(activeIndex, Math.max(0, modules.length - 1));
  if (modules.length === 0) return null;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] lg:gap-10">
      <div role="tablist" aria-label="Modules" className="flex flex-col gap-1">
        {modules.map((item, index) => {
          const selected = index === activeAt;
          return (
            <button
              key={`${index}-${item.title}`}
              type="button"
              role="tab"
              id={`module-tab-${index + 1}`}
              aria-selected={selected}
              aria-controls={`module-panel-${index + 1}`}
              onClick={() => setActiveIndex(index)}
              className={`flex min-w-0 items-baseline gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${
                selected ? 'bg-default/40' : 'hover:bg-default/20'
              }`}
            >
              <span className="shrink-0 text-muted">{`Module ${index + 1}`}</span>
              <span className="min-w-0 text-pretty">{item.title}</span>
            </button>
          );
        })}
      </div>

      <div className="grid">
        {modules.map((item, index) => {
          const selected = index === activeAt;
          return (
            <div
              key={`${index}-${item.title}`}
              id={`module-panel-${index + 1}`}
              role="tabpanel"
              aria-labelledby={`module-tab-${index + 1}`}
              aria-hidden={!selected}
              inert={!selected}
              className={`col-start-1 row-start-1 flex flex-col gap-6 ${selected ? '' : 'invisible'}`}
            >
              <Typography type="h4" weight="normal" className="tracking-tight">
                {item.title}
              </Typography>

              <ol className="flex flex-col gap-5">
                {item.chapters.map((chapter, chapterIndex) => (
                  <li key={`${index}-${chapterIndex}`} className="flex gap-4">
                    <span className="w-6 shrink-0 pt-0.5 text-sm tabular-nums text-muted">
                      {String(chapterIndex + 1).padStart(2, '0')}
                    </span>
                    <div className="flex min-w-0 flex-col gap-1">
                      <Typography type="body">{chapter.title}</Typography>
                      {chapter.summary ? (
                        <Typography type="body-sm" color="muted" className="text-pretty leading-6">
                          {chapter.summary}
                        </Typography>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function HowItWorks({ copy }: { copy: HowItWorksCopy }) {
  return (
    <section id="how-it-works" className="flex scroll-mt-[var(--app-navbar-height)] flex-col gap-20 py-24">
      <div className="flex flex-col gap-10">
        <div className="flex max-w-xl flex-col gap-3">
          <Typography type="h3" weight="normal">
            {copy.heading}
          </Typography>
          {copy.intro ? (
            <Typography type="body" color="muted" className="text-pretty leading-7">
              {copy.intro}
            </Typography>
          ) : null}
        </div>

        <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {copy.steps.map((step, index) => (
            <li key={`${index}-${step.verb}`} className="flex flex-col gap-4 rounded-2xl bg-default/30 p-5">
              <span className="text-xs tabular-nums text-muted">{String(index + 1).padStart(2, '0')}</span>
              <div className="flex flex-col gap-1">
                <Typography type="h5" weight="normal" className="tracking-tight">
                  {step.verb}
                </Typography>
                <Typography type="body-sm" color="muted" className="leading-6">
                  {step.text}
                </Typography>
              </div>
            </li>
          ))}
        </ol>

        <Link
          href={PUBLIC_REVIEW.href}
          className="group flex items-center justify-between gap-4 rounded-2xl bg-accent-lighter px-5 py-4 transition-opacity hover:opacity-85 dark:bg-primary/15"
        >
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-medium">{copy.reviewTitle}</span>
            {copy.reviewText ? <span className="text-sm text-muted">{copy.reviewText}</span> : null}
          </span>
          <HugeiconsIcon
            icon={ArrowRight01Icon}
            size={18}
            strokeWidth={1.75}
            className="shrink-0 text-brand transition-transform group-hover:translate-x-0.5"
          />
        </Link>
      </div>

      <div id="contents" className="flex scroll-mt-[var(--app-navbar-height)] flex-col gap-8">
        <div className="flex max-w-xl flex-col gap-3">
          <Typography type="h3" weight="normal">
            {copy.modulesHeading}
          </Typography>
          {copy.modulesIntro ? (
            <Typography type="body" color="muted" className="text-pretty leading-7">
              {copy.modulesIntro}
            </Typography>
          ) : null}
        </div>

        <ModulePicker modules={copy.modules} />
      </div>
    </section>
  );
}
