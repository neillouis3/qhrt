'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { Button } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import type { IconSvgElement } from '@hugeicons/react';
import { ArrowLeft01Icon, ArrowRight01Icon } from '@hugeicons/core-free-icons';

const LEAVE_CLASS = 'px-1 text-sm text-muted transition-colors hover:text-foreground';

/** Quiet text control used for Leave on every focus page. */
export function FocusLeave({ href, onPress }: { href?: string; onPress?: () => void }) {
  if (href) {
    return (
      <Link href={href} className={LEAVE_CLASS}>
        Leave
      </Link>
    );
  }
  return (
    <button type="button" className={LEAVE_CLASS} onClick={onPress}>
      Leave
    </button>
  );
}

/** Round arrow used for Back on every focus page. */
export function FocusBack({ onPress, isDisabled }: { onPress: () => void; isDisabled?: boolean }) {
  return (
    <Button
      size="sm"
      variant="tertiary"
      aria-label="Back"
      className="size-9 min-w-9 rounded-full p-0"
      isDisabled={isDisabled}
      onPress={onPress}
    >
      <HugeiconsIcon icon={ArrowLeft01Icon} size={18} strokeWidth={1.5} />
    </Button>
  );
}

/** The one primary action. Text pill by default, round arrow when `iconOnly`. */
export function FocusPrimary({
  label,
  onPress,
  isDisabled,
  isPending,
  iconOnly = false,
}: {
  label: string;
  onPress: () => void;
  isDisabled?: boolean;
  isPending?: boolean;
  iconOnly?: boolean;
}) {
  if (iconOnly) {
    return (
      <Button
        size="sm"
        variant="primary"
        aria-label={label}
        className="size-9 min-w-9 rounded-full p-0"
        isPending={isPending}
        isDisabled={isDisabled}
        onPress={onPress}
      >
        <HugeiconsIcon icon={ArrowRight01Icon} size={18} strokeWidth={1.5} />
      </Button>
    );
  }
  return (
    <Button size="sm" variant="primary" isPending={isPending} isDisabled={isDisabled} onPress={onPress}>
      {label}
    </Button>
  );
}

/** Icon-only button for pause, replay, full screen and similar utilities. */
export function FocusIconButton({
  label,
  icon,
  onPress,
  isDisabled,
}: {
  label: string;
  icon: IconSvgElement;
  onPress: () => void;
  isDisabled?: boolean;
}) {
  return (
    <Button size="sm" variant="ghost" aria-label={label} isDisabled={isDisabled} onPress={onPress}>
      <HugeiconsIcon icon={icon} size={18} strokeWidth={1.5} />
    </Button>
  );
}

/**
 * The right-hand cluster on every focus page: Leave, Back, then the main action.
 * Utilities such as pause or replay go in `leadingActions` of the layout.
 */
export function FocusNav({
  leaveHref,
  onLeave,
  hideLeave = false,
  onBack,
  backDisabled,
  primary,
}: {
  leaveHref?: string;
  onLeave?: () => void;
  hideLeave?: boolean;
  onBack?: () => void;
  backDisabled?: boolean;
  primary?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {hideLeave ? null : <FocusLeave href={leaveHref} onPress={onLeave} />}
      {onBack ? <FocusBack onPress={onBack} isDisabled={backDisabled} /> : null}
      {primary}
    </div>
  );
}
