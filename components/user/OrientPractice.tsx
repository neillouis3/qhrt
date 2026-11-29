'use client';

import { useState } from 'react';
import { Button, Typography } from '@heroui/react';
import { GuideStage } from '@/components/user/GuideStage';
import { usePhaseTimer } from '@/components/user/usePhaseTimer';
import { SenseAid } from '@/components/user/WindDownAids';

const STEP_MS = 20_000;

const STEPS = [
  { title: 'Place', sense: 'see', prompt: 'Name the room you are in.' },
  { title: 'Support', sense: 'feel', prompt: 'Feel the chair or the floor holding you.' },
  { title: 'Still', sense: 'see', prompt: 'Look at one thing that is not moving.' },
] as const;

export default function OrientPractice({ onFinished }: { onFinished?: () => void } = {}) {
  const [started, setStarted] = useState(false);
  const [step, setStep] = useState(0);
  const done = started && step >= STEPS.length;
  const current = STEPS[Math.min(step, STEPS.length - 1)]!;
  const { fill, remaining } = usePhaseTimer(
    started && !done,
    STEP_MS,
    () => setStep((index) => index + 1),
    step
  );

  if (done) {
    return (
      <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-sm flex-1 flex-col items-center justify-center gap-4 px-6 py-20 text-center">
        <SenseAid sense="see" />
        <Typography type="h3" weight="normal">
          You are here
        </Typography>
        <Typography type="body-sm" color="muted">
          Place, support, and one still thing. That is enough for now.
        </Typography>
        {onFinished ? (
          <Button variant="primary" onPress={onFinished}>
            Continue
          </Button>
        ) : null}
      </main>
    );
  }

  if (!started) {
    return (
      <main className="relative z-10 mx-auto flex min-h-0 w-full max-w-sm flex-1 flex-col items-center justify-center gap-5 px-6 py-20 text-center">
        <Typography type="h3" weight="normal">
          Orient
        </Typography>
        <SenseAid sense="see" />
        <Typography type="body-sm" color="muted">
          Three short notices. Where you are, what is holding you, and one thing that is still.
        </Typography>
        <button
          type="button"
          onClick={() => setStarted(true)}
          className="text-sm text-foreground underline-offset-4 hover:underline"
        >
          Start
        </button>
      </main>
    );
  }

  return (
    <GuideStage
      kicker={`${step + 1} of ${STEPS.length}`}
      title={current.title}
      prompt={current.prompt}
      fill={fill}
      remaining={remaining}
      waiting={false}
      action={
        <Typography type="body-xs" color="muted">
          The next notice starts when the count ends.
        </Typography>
      }
    >
      <SenseAid sense={current.sense} className="size-full" />
    </GuideStage>
  );
}
