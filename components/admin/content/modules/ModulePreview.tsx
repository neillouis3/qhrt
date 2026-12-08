'use client';

import { useSyncExternalStore } from 'react';
import { Typography, buttonVariants } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { GridViewIcon, Image01Icon } from '@hugeicons/core-free-icons';
import AppCard from '@/components/ui/AppCard';
import CoverWash from '@/components/ui/CoverWash';

type PreviewStyle = 'cover' | 'library';
type PreviewScope = 'page' | 'editor';

function previewStore(scope: PreviewScope) {
  const key = `qhrt.admin.module.preview.${scope}`;
  const listeners = new Set<() => void>();
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read(): PreviewStyle {
      try {
        return localStorage.getItem(key) === 'library' ? 'library' : 'cover';
      } catch {
        return 'cover';
      }
    },
    write(style: PreviewStyle) {
      try {
        localStorage.setItem(key, style);
      } catch {
        // Private mode or quota; the choice just isn't kept.
      }
      listeners.forEach((listener) => listener());
    },
  };
}

const previewStores: Record<PreviewScope, ReturnType<typeof previewStore>> = {
  page: previewStore('page'),
  editor: previewStore('editor'),
};

function PreviewSwitch({
  style,
  onChange,
}: {
  style: PreviewStyle;
  onChange: (style: PreviewStyle) => void;
}) {
  return (
    <div role="group" aria-label="Preview style" className="flex rounded-full bg-default/40 p-0.5">
      {(
        [
          { id: 'cover', label: 'Cover', icon: Image01Icon },
          { id: 'library', label: 'Library', icon: GridViewIcon },
        ] as const
      ).map((option) => {
        const selected = style === option.id;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={selected}
            aria-label={option.label}
            title={option.label}
            onClick={() => onChange(option.id)}
            className={`flex size-8 items-center justify-center rounded-full transition-colors ${
              selected ? 'bg-foreground text-background' : 'text-muted hover:text-foreground'
            }`}
          >
            <HugeiconsIcon icon={option.icon} size={16} strokeWidth={1.5} />
          </button>
        );
      })}
    </div>
  );
}

export function ModulePreview({
  title,
  description,
  slug,
  visible,
  lessonCount = 0,
  compact = false,
  scope = 'page',
}: {
  title: string;
  description: string;
  slug: string;
  visible: boolean;
  lessonCount?: number;
  /** A card on the module page, rather than the tall column in the editor. */
  compact?: boolean;
  /** Page and editor keep their own cover or library choice. */
  scope?: PreviewScope;
}) {
  const store = previewStores[scope];
  const style = useSyncExternalStore(store.subscribe, store.read, () => 'cover' as PreviewStyle);
  const name = title.trim() || 'Untitled module';
  const summary = description.trim();
  const seed = slug.trim() || name;
  const status = !visible
    ? 'Draft'
    : lessonCount > 0
      ? `${lessonCount} chapter${lessonCount === 1 ? '' : 's'}`
      : 'No chapters yet';

  return (
    <aside className={`flex flex-col gap-3 ${compact ? '' : 'h-full min-h-[28rem]'}`}>
      {compact ? null : (
        <div className="flex items-center gap-3">
          <p className="text-xs text-muted">Preview</p>
          <PreviewSwitch style={style} onChange={store.write} />
        </div>
      )}
      {style === 'library' ? (
        <AppCard className={`flex flex-col overflow-hidden p-0 ${visible ? '' : 'bg-default/15 ring-1 ring-foreground/8'}`}>
          <div className={visible ? '' : 'grayscale opacity-45'}>
            <CoverWash seed={seed} band />
          </div>
          <div className="flex flex-col gap-3 p-4">
            <Typography type="body" className={`font-medium tracking-tight ${visible ? '' : 'text-muted'}`}>
              {name}
            </Typography>
            {summary ? (
              <Typography type="body-sm" color="muted" className={`line-clamp-3 ${visible ? '' : 'opacity-65'}`}>
                {summary}
              </Typography>
            ) : null}
            <div className="mt-auto flex items-center justify-between gap-3 pt-1">
              <Typography type="body-xs" color="muted">
                {status}
              </Typography>
              {visible ? (
                <span className={buttonVariants({ size: 'sm', variant: 'primary' })}>Open</span>
              ) : null}
            </div>
          </div>
        </AppCard>
      ) : compact ? (
        <div className={`overflow-hidden rounded-2xl bg-default/30 ${visible ? '' : 'opacity-60'}`}>
          <div className="relative h-28">
            <CoverWash seed={seed} fill />
          </div>
          <div className="flex flex-col gap-1 px-4 py-4">
            <Typography type="body" className="font-medium tracking-tight">
              {name}
            </Typography>
            {summary ? (
              <Typography type="body-sm" color="muted" className="line-clamp-3">
                {summary}
              </Typography>
            ) : null}
            <p className="pt-1 text-sm text-muted">{status}</p>
          </div>
        </div>
      ) : (
        <div className={`relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl ${visible ? '' : 'opacity-60'}`}>
          <CoverWash seed={seed} fill />
          <div className="relative z-10 flex flex-1 flex-col justify-end gap-4 p-6">
            <div className="flex flex-col gap-2">
              <Typography type="h4" weight="normal" className={`tracking-tight ${title.trim() ? '' : 'text-muted'}`}>
                {name}
              </Typography>
              {summary ? (
                <Typography type="body-sm" color="muted" className="line-clamp-4">
                  {summary}
                </Typography>
              ) : null}
            </div>
            <p className="text-sm text-muted">{status}</p>
          </div>
        </div>
      )}
    </aside>
  );
}
