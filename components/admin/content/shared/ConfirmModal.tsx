'use client';

import { useMemo, useState } from 'react';
import { Input, Label } from '@heroui/react';
import Modal from '@/components/ui/Modal';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makeCode() {
  let out = '';
  for (let i = 0; i < 6; i += 1) {
    out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return out;
}

export function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  variant = 'danger',
  requireCode = variant === 'danger',
}: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  variant?: 'danger' | 'primary';
  requireCode?: boolean;
}) {
  const code = useMemo(() => (isOpen && requireCode ? makeCode() : ''), [isOpen, requireCode]);
  const [typed, setTyped] = useState('');
  const matches = !requireCode || typed.trim().toUpperCase() === code;
  const close = () => {
    setTyped('');
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={close} title={title} size="sm">
      <p className="mb-6 text-sm text-muted">{message}</p>
      {requireCode ? (
        <div className="mb-6 flex flex-col gap-3">
          <p className="text-sm">
            Type <span className="font-medium tracking-widest tabular-nums">{code}</span> to confirm.
          </p>
          <div className="flex flex-col gap-1">
            <Label htmlFor="confirm-delete-code">Confirmation code</Label>
            <Input
              id="confirm-delete-code"
              fullWidth
              autoComplete="off"
              spellCheck={false}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              placeholder={code}
            />
          </div>
        </div>
      ) : null}
      <div className="flex justify-end gap-3">
        <button
          type="button"
          onClick={close}
          className="rounded-lg border border-border px-4 py-2 text-sm text-muted hover:bg-default/40"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!matches}
          onClick={() => {
            if (!matches) return;
            onConfirm();
            close();
          }}
          className={`rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
            variant === 'danger' ? 'bg-red-600 hover:bg-red-700' : 'bg-primary hover:bg-primary-dark'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
