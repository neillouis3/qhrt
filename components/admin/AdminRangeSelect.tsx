'use client';

import { Dropdown, buttonVariants } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDown01Icon } from '@hugeicons/core-free-icons';

export type AdminTimeRange = '7d' | '30d';

const OPTIONS: { id: AdminTimeRange; label: string }[] = [
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
];

export function AdminRangeSelect({
  value,
  onChange,
}: {
  value: AdminTimeRange;
  onChange: (value: AdminTimeRange) => void;
}) {
  const current = OPTIONS.find((option) => option.id === value) ?? OPTIONS[1]!;

  return (
    <Dropdown>
      <Dropdown.Trigger
        className={`${buttonVariants({ size: 'sm', variant: 'secondary' })} inline-flex flex-row items-center gap-1.5 whitespace-nowrap data-[pressed=true]:bg-(--button-bg)! data-[pressed=true]:transform-none! active:bg-(--button-bg)! active:transform-none!`}
      >
        <span>{current.label}</span>
        <HugeiconsIcon icon={ArrowDown01Icon} size={14} strokeWidth={1.75} className="shrink-0" />
      </Dropdown.Trigger>
      <Dropdown.Popover placement="bottom end" className="min-w-40">
        <Dropdown.Menu
          aria-label="Time range"
          onAction={(key) => onChange(String(key) as AdminTimeRange)}
        >
          {OPTIONS.map((option) => (
            <Dropdown.Item
              key={option.id}
              id={option.id}
              textValue={option.label}
              className={option.id === value ? 'bg-default/50' : undefined}
            >
              <span className="text-sm">{option.label}</span>
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}
