'use client';

import { HugeiconsIcon } from '@hugeicons/react';
import { Download01Icon } from '@hugeicons/core-free-icons';

export function ExportButton({ href, label = 'Export CSV' }: { href: string; label?: string }) {
  return (
    <a
      href={href}
      download
      className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-default/40 px-3 text-sm text-foreground transition-colors hover:bg-default/60"
    >
      <HugeiconsIcon icon={Download01Icon} size={16} strokeWidth={1.5} />
      {label}
    </a>
  );
}
