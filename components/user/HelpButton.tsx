'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button, Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon, HelpCircleIcon } from '@hugeicons/core-free-icons';
import Modal from '@/components/ui/Modal';
import CrisisResources from '@/components/ui/CrisisResources';
import AskSupportForm from '@/components/user/AskSupportForm';
import { pathEnabled, useAppSettings } from '@/hooks/useAppSettings';

type HelpTab = 'ask' | 'breather' | 'urgent';

const TABS: { id: HelpTab; label: string }[] = [
  { id: 'ask', label: 'Message us' },
  { id: 'breather', label: 'Take a breather' },
  { id: 'urgent', label: 'Urgent help' },
];

const QUICK_RESETS = [
  {
    label: 'Grounding',
    detail: 'Come back to the room through your five senses.',
    href: '/wind-down/grounding',
    minutes: '2 min',
  },
  {
    label: 'Slow breathing',
    detail: 'Follow a calm visual pace for inhale and exhale.',
    href: '/breathe',
    minutes: '2 min',
  },
  {
    label: 'One-minute pause',
    detail: 'One quiet minute with nothing to change.',
    href: '/pause',
    minutes: '1 min',
  },
] as const;

export default function HelpButton({
  iconOnly = false,
  label = 'Help',
}: {
  iconOnly?: boolean;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const settings = useAppSettings();
  const [chosenTab, setTab] = useState<HelpTab>('ask');
  const tabs = TABS.filter((item) => item.id !== 'ask' || settings.supportEnabled);
  const tab = chosenTab === 'ask' && !settings.supportEnabled ? 'breather' : chosenTab;
  const resets = QUICK_RESETS.filter((item) => pathEnabled(settings, item.href));

  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        isIconOnly={iconOnly}
        aria-label={label}
        onPress={() => setOpen(true)}
      >
        <HugeiconsIcon icon={HelpCircleIcon} size={16} strokeWidth={1.5} />
        {iconOnly ? null : label}
      </Button>

      <Modal isOpen={open} onClose={() => setOpen(false)} title="Need a hand?" size="md">
        <div className="flex flex-col gap-5">
          <div
            role="tablist"
            aria-label="Help options"
            className={`grid gap-1 rounded-xl bg-default/35 p-1 ${tabs.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}
          >
            {tabs.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted hover:text-foreground'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {tab === 'ask' ? (
            <AskSupportForm compact onNavigate={() => setOpen(false)} />
          ) : null}

          {tab === 'breather' ? (
            <div className="flex flex-col gap-2">
              {resets.length === 0 ? (
                <Typography type="body-sm" color="muted">
                  Quick resets are paused right now.
                </Typography>
              ) : null}
              {resets.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="group flex items-center justify-between gap-3 rounded-xl bg-default/30 px-4 py-3 transition-colors hover:bg-default/50"
                >
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-sm font-medium">{item.label}</span>
                    <span className="text-xs text-muted">{item.detail}</span>
                  </div>
                  <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted group-hover:text-foreground">
                    {item.minutes}
                    <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={1.75} />
                  </span>
                </Link>
              ))}
            </div>
          ) : null}

          {tab === 'urgent' ? (
            <CrisisResources variant="full" />
          ) : (
            <div className="border-t border-border pt-3">
              <Typography type="body-xs" color="muted">
                Need urgent support? Call or text{' '}
                <Link href="tel:988" className="text-brand underline-offset-2 hover:underline">
                  988
                </Link>
                {' '}or call{' '}
                <Link href="tel:911" className="text-brand underline-offset-2 hover:underline">
                  911
                </Link>
                .
              </Typography>
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}
