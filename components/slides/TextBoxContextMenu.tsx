'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { HugeiconsIcon } from '@hugeicons/react';
import type { IconSvgElement } from '@hugeicons/react';
import {
  AlignHorizontalCenterIcon,
  ArrowRight01Icon,
  ClipboardPasteIcon,
  ClipboardTypeIcon,
  Copy01Icon,
  Delete02Icon,
  Layers01Icon,
  PencilEdit02Icon,
  Scissor01Icon,
} from '@hugeicons/core-free-icons';

export type TextBoxMenuAction =
  | 'cut'
  | 'copy'
  | 'paste'
  | 'pastePlain'
  | 'delete'
  | 'edit'
  | 'front'
  | 'forward'
  | 'backward'
  | 'back'
  | 'centerX'
  | 'centerY';

export function TextBoxContextMenu({
  x,
  y,
  canPaste,
  onAction,
  onClose,
}: {
  x: number;
  y: number;
  canPaste: boolean;
  onAction: (action: TextBoxMenuAction) => void;
  onClose: () => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [sub, setSub] = useState<'order' | 'center' | null>(null);
  const left = Math.max(8, Math.min(x, window.innerWidth - 248));
  const top = Math.max(8, Math.min(y, window.innerHeight - 360));

  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (event.target instanceof Node && rootRef.current?.contains(event.target)) return;
      onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const run = (action: TextBoxMenuAction) => {
    onAction(action);
    onClose();
  };

  return createPortal(
    <div
      ref={rootRef}
      role="menu"
      className="fixed z-[90] min-w-56 rounded-xl bg-background py-1 text-sm shadow-lg ring-1 ring-foreground/10"
      style={{ left, top }}
    >
      <MenuItem icon={Scissor01Icon} label="Cut" shortcut="Ctrl+X" onClick={() => run('cut')} />
      <MenuItem icon={Copy01Icon} label="Copy" shortcut="Ctrl+C" onClick={() => run('copy')} />
      <MenuItem
        icon={ClipboardPasteIcon}
        label="Paste"
        shortcut="Ctrl+V"
        disabled={!canPaste}
        onClick={() => run('paste')}
      />
      <MenuItem
        icon={ClipboardTypeIcon}
        label="Paste without formatting"
        shortcut="Ctrl+Shift+V"
        disabled={!canPaste}
        onClick={() => run('pastePlain')}
      />
      <MenuItem icon={Delete02Icon} label="Delete" onClick={() => run('delete')} />
      <div className="my-1 h-px bg-foreground/10" />
      <MenuItem icon={PencilEdit02Icon} label="Edit text" onClick={() => run('edit')} />
      <div className="my-1 h-px bg-foreground/10" />
      <SubItem
        icon={Layers01Icon}
        label="Order"
        open={sub === 'order'}
        onOpen={() => setSub('order')}
        onLeave={() => setSub((current) => (current === 'order' ? null : current))}
      >
        <MenuItem label="Bring to front" onClick={() => run('front')} />
        <MenuItem label="Bring forward" onClick={() => run('forward')} />
        <MenuItem label="Send backward" onClick={() => run('backward')} />
        <MenuItem label="Send to back" onClick={() => run('back')} />
      </SubItem>
      <SubItem
        icon={AlignHorizontalCenterIcon}
        label="Center on page"
        open={sub === 'center'}
        onOpen={() => setSub('center')}
        onLeave={() => setSub((current) => (current === 'center' ? null : current))}
      >
        <MenuItem label="Horizontally" onClick={() => run('centerX')} />
        <MenuItem label="Vertically" onClick={() => run('centerY')} />
      </SubItem>
    </div>,
    document.body,
  );
}

function MenuItem({
  icon,
  label,
  shortcut,
  disabled,
  onClick,
}: {
  icon?: IconSvgElement;
  label: string;
  shortcut?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      className="flex w-full items-center gap-3 px-3 py-1.5 text-left text-foreground hover:bg-default/50 disabled:text-muted disabled:hover:bg-transparent"
      onClick={onClick}
    >
      <span className="grid size-4 shrink-0 place-items-center">
        {icon ? <HugeiconsIcon icon={icon} size={14} strokeWidth={1.75} /> : null}
      </span>
      <span className="flex-1">{label}</span>
      {shortcut ? <span className="text-xs text-muted">{shortcut}</span> : null}
    </button>
  );
}

function SubItem({
  icon,
  label,
  open,
  onOpen,
  onLeave,
  children,
}: {
  icon: IconSvgElement;
  label: string;
  open: boolean;
  onOpen: () => void;
  onLeave: () => void;
  children: ReactNode;
}) {
  return (
    <div className="relative" onPointerEnter={onOpen} onPointerLeave={onLeave}>
      <button
        type="button"
        role="menuitem"
        className={`flex w-full items-center gap-3 px-3 py-1.5 text-left hover:bg-default/50 ${open ? 'bg-default/40' : ''}`}
      >
        <span className="grid size-4 shrink-0 place-items-center">
          <HugeiconsIcon icon={icon} size={14} strokeWidth={1.75} />
        </span>
        <span className="flex-1">{label}</span>
        <HugeiconsIcon icon={ArrowRight01Icon} size={12} strokeWidth={1.75} className="text-muted" />
      </button>
      {open ? (
        <div className="absolute top-0 left-full z-10 min-w-44 rounded-xl bg-background py-1 shadow-lg ring-1 ring-foreground/10">
          {children}
        </div>
      ) : null}
    </div>
  );
}
