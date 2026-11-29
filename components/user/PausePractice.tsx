'use client';

import { useState } from 'react';
import { Button, Typography } from '@heroui/react';
import { usePhaseTimer } from '@/components/user/usePhaseTimer';

const PAUSE_MS = 60_000;

function Ring({ fill }: { fill: number }) {
  return (
    <svg viewBox="0 0 120 120" className="absolute size-[min(56vmin,18rem)]" aria-hidden>
      <circle cx="60" cy="60" r="54" fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1.5" />
      <circle
        cx="60"
        cy="60"
        r="54"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.55"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeDasharray={`${Math.PI * 2 * 54}`}
        strokeDashoffset={`${Math.PI * 2 * 54 * (1 - fill)}`}
        transform="rotate(-90 60 60)"
      />
    </svg>
  );
}

export default function PausePractice({ onFinished }: { onFinished?: () => void } = {}) {
  const [started, setStarted] = useState(false);
  const [done, setDone] = useState(false);
  const running = started && !done;
  const { fill, remaining } = usePhaseTimer(running, PAUSE_MS, () => setDone(true), 'pause');

  if (done) {
    return (
      <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-sm flex-1 flex-col items-center justify-center gap-4 px-6 py-20 text-center">
        <Typography type="h3" weight="normal">
          That minute is yours
        </Typography>
        <Typography type="body-sm" color="muted">
          You stayed with it. You can stop here, or sit a little longer.
        </Typography>
        {onFinished ? (
          <Button variant="primary" onPress={onFinished}>
            Continue
          </Button>
        ) : null}
      </main>
    );
  }

  return (
    <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-sm flex-1 flex-col items-center justify-center gap-8 px-6 py-20 text-center">
      <div className="flex flex-col gap-1">
        <Typography type="h3" weight="normal">
          Pause
        </Typography>
        <Typography type="body-sm" color="muted">
          {started ? 'Stay with the breath you already have.' : 'One minute. You do not have to change anything.'}
        </Typography>
      </div>
      <button
        type="button"
        disabled={started}
        onClick={() => setStarted(true)}
        aria-label={started ? 'Pause in progress' : 'Start a one minute pause'}
        className="relative flex size-[min(56vmin,18rem)] items-center justify-center text-foreground outline-none disabled:cursor-default"
      >
        <Ring fill={running ? fill : 0} />
        <span className="text-3xl tabular-nums">{started ? remaining : '60'}</span>
      </button>
      {started ? null : (
        <button type="button" onClick={() => setStarted(true)} className="text-sm text-foreground underline-offset-4 hover:underline">
          Start
        </button>
      )}
    </main>
  );
}
