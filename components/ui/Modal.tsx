'use client';

import { Modal as HeroModal, useOverlayState } from '@heroui/react';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  /** When false, `title` is only the dialog name. */
  heading?: boolean;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  /** Drop the dialog’s built-in padding so content can sit on the edges. */
  bleed?: boolean;
  /** Extra-wide dialogs only: stretch to a taller min-height. Default on. */
  tall?: boolean;
}

const sizeMap = {
  sm: 'sm',
  md: 'md',
  lg: 'lg',
  xl: 'lg',
} as const;

export default function Modal({
  isOpen,
  onClose,
  title,
  heading = true,
  children,
  size = 'md',
  className,
  bleed = false,
  tall = true,
}: ModalProps) {
  const state = useOverlayState({
    isOpen,
    onOpenChange: (open) => {
      if (!open) onClose();
    },
  });

  return (
    <HeroModal state={state}>
      <HeroModal.Backdrop variant="blur">
        <HeroModal.Container
          size={sizeMap[size]}
          placement="center"
          style={
            size === 'xl'
              ? { width: 'min(72rem, calc(100vw - 2rem))', maxWidth: 'min(72rem, calc(100vw - 2rem))' }
              : undefined
          }
        >
          <HeroModal.Dialog
            aria-label={title}
            className={className}
            style={
              size === 'xl'
                ? {
                    width: '100%',
                    maxWidth: 'none',
                    ...(tall ? { minHeight: 'min(40rem, calc(100vh - 4rem))' } : {}),
                    ...(bleed ? { padding: 0 } : {}),
                  }
                : bleed
                  ? { padding: 0 }
                  : undefined
            }
          >
            <HeroModal.CloseTrigger />
            {title && heading ? (
              <HeroModal.Header>
                <HeroModal.Heading>{title}</HeroModal.Heading>
              </HeroModal.Header>
            ) : null}
            <HeroModal.Body className={bleed ? 'p-0' : undefined} style={bleed ? { padding: 0 } : undefined}>
              {children}
            </HeroModal.Body>
          </HeroModal.Dialog>
        </HeroModal.Container>
      </HeroModal.Backdrop>
    </HeroModal>
  );
}
