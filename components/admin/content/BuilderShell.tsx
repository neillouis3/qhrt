import Link from 'next/link';
import type { ReactNode } from 'react';
import { Typography } from '@heroui/react';

function ChevronLeftIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-3.5" fill="none" aria-hidden>
      <path
        d="M10 3 5 8l5 5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-3.5" fill="none" aria-hidden>
      <path
        d="M6 3l5 5-5 5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BuilderShell({
  backHref,
  backLabel,
  title,
  subtitle,
  mark,
  detail,
  steps,
  currentStep,
  actions,
  workspace,
  canvas,
  heading,
  children,
}: {
  backHref?: string;
  backLabel?: string;
  title: string;
  subtitle?: string;
  /** Sits under the title and description, such as a module badge. */
  mark?: ReactNode;
  /** A quiet line under the title, such as visibility. */
  detail?: ReactNode;
  steps?: { key: string; label: string; href: string }[];
  currentStep?: string;
  actions?: ReactNode;
  /** Full-width editor, the same idea as a design canvas. */
  workspace?: boolean;
  /** Fill the page under the navbar. The presentation builder uses this. */
  canvas?: boolean;
  /** Replaces the page title when `canvas` is set. */
  heading?: ReactNode;
  children: ReactNode;
}) {
  const currentIndex = steps?.findIndex((step) => step.key === currentStep) ?? -1;
  const topPad = backHref && backLabel ? 'pt-6 lg:pt-7' : 'pt-3 lg:pt-4';
  const frame = workspace
    ? 'mx-auto flex w-full max-w-none flex-1 flex-col gap-4 px-5 py-6 lg:px-7'
    : `mx-auto flex w-full max-w-none flex-1 flex-col gap-6 px-5 pb-6 lg:px-7 lg:pb-7 ${topPad}`;

  if (canvas) {
    return (
      <div className="flex h-full min-h-0 w-full flex-1 flex-col bg-background">
        {heading || actions ? (
          <div className="flex shrink-0 items-start justify-between gap-4 px-4 py-2">
            <div className="min-w-0 flex-1">{heading}</div>
            {actions ? <div className="shrink-0">{actions}</div> : null}
          </div>
        ) : null}
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
        <div className={frame}>
        <div className={`flex flex-col ${workspace ? 'gap-3' : 'gap-5'}`}>
          {backHref && backLabel ? (
            <Link
              href={backHref}
              className="inline-flex w-fit items-center gap-1 text-sm text-muted hover:text-foreground"
            >
              <ChevronLeftIcon />
              {backLabel}
            </Link>
          ) : null}
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-4">
              <div className="flex min-w-0 flex-col gap-1">
                <Typography type="h3" weight="normal">
                  {title}
                </Typography>
                {subtitle ? (
                  <Typography type="body-sm" color="muted">
                    {subtitle}
                  </Typography>
                ) : null}
                {detail}
              </div>
              {mark}
            </div>
            {actions ? <div className="shrink-0">{actions}</div> : null}
          </div>
          {steps && steps.length > 0 ? (
            <ol className="flex flex-wrap items-center gap-1">
              {steps.map((step, index) => {
                const active = step.key === currentStep;
                const reachable = index <= currentIndex;
                return (
                  <li key={step.key} className="flex items-center gap-1">
                    {index > 0 ? (
                      <span className="text-muted">
                        <ChevronRightIcon />
                      </span>
                    ) : null}
                    {reachable ? (
                      <Link
                        href={step.href}
                        className={`text-sm ${active ? 'text-foreground' : 'text-muted hover:text-foreground'}`}
                      >
                        {step.label}
                      </Link>
                    ) : (
                      <span className="text-sm text-muted">{step.label}</span>
                    )}
                  </li>
                );
              })}
            </ol>
          ) : null}
        </div>
        {children}
      </div>
    </div>
  );
}
