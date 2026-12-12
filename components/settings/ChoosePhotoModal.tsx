'use client';

import { useRef, useState } from 'react';
import { Button, Typography } from '@heroui/react';
import Modal from '@/components/ui/Modal';

export const PRESET_AVATARS = [
  { id: 'curly', src: '/avatars/curly.jpg', label: 'Curly hair' },
  { id: 'collar', src: '/avatars/collar.jpg', label: 'Collar' },
  { id: 'apple', src: '/avatars/apple.jpg', label: 'Apple' },
  { id: 'cat', src: '/avatars/cat.jpg', label: 'Cat' },
  { id: 'orange', src: '/avatars/orange.jpg', label: 'Orange' },
  { id: 'kite-face', src: '/avatars/kite-face.jpg', label: 'Kite' },
  { id: 'kite-heart', src: '/avatars/kite-heart.jpg', label: 'Heart kite' },
  { id: 'kite-sun', src: '/avatars/kite-sun.jpg', label: 'Sun kite' },
  { id: 'kite-smile', src: '/avatars/kite-smile.jpg', label: 'Smiling kite' },
  { id: 'kite-patch', src: '/avatars/kite-patch.jpg', label: 'Patch kite' },
  { id: 'flowers', src: '/avatars/flowers.jpg', label: 'Flowers' },
  { id: 'branch', src: '/avatars/branch.jpg', label: 'Branch' },
  { id: 'daisy', src: '/avatars/daisy.jpg', label: 'Daisy' },
  { id: 'anemone', src: '/avatars/anemone.jpg', label: 'Anemone' },
  { id: 'snake', src: '/avatars/snake.jpg', label: 'Snake' },
  { id: 'bird', src: '/avatars/bird.jpg', label: 'Bird' },
  { id: 'pumpkin', src: '/avatars/pumpkin.jpg', label: 'Pumpkin' },
  { id: 'snowman', src: '/avatars/snowman.jpg', label: 'Snowman' },
  { id: 'tree', src: '/avatars/tree.jpg', label: 'Tree' },
  { id: 'ornaments', src: '/avatars/ornaments.jpg', label: 'Ornaments' },
] as const;

export function ChoosePhotoModal({
  isOpen,
  onClose,
  saving,
  error,
  onFile,
}: {
  isOpen: boolean;
  onClose: () => void;
  saving: boolean;
  error: string;
  onFile: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loadError, setLoadError] = useState('');

  const choosePreset = async (src: string) => {
    setLoadError('');
    const response = await fetch(src);
    if (!response.ok) {
      setLoadError('Could not load that avatar.');
      return;
    }
    const blob = await response.blob();
    onFile(new File([blob], 'avatar.jpg', { type: blob.type || 'image/jpeg' }));
  };

  const message = loadError || error;

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (saving) return;
        onClose();
      }}
      title="Choose a photo"
      size="lg"
    >
      <div className="flex flex-col gap-5">
        <Typography type="body-sm" color="muted">
          Pick an avatar, or upload your own.
        </Typography>
        <div className="flex flex-wrap justify-center gap-3">
          {PRESET_AVATARS.map((avatar) => (
            <button
              key={avatar.id}
              type="button"
              aria-label={avatar.label}
              disabled={saving}
              onClick={() => void choosePreset(avatar.src)}
              className="size-16 overflow-hidden rounded-full outline-none ring-1 ring-foreground/10 focus-visible:ring-2 focus-visible:ring-brand/40 disabled:opacity-50"
            >
              <img src={avatar.src} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
        {saving ? (
          <Typography type="body-sm" color="muted">
            Saving…
          </Typography>
        ) : null}
        {message ? (
          <Typography type="body-sm" className="text-danger">
            {message}
          </Typography>
        ) : null}
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onFile(file);
            event.target.value = '';
          }}
        />
        <Button
          size="sm"
          variant="secondary"
          fullWidth
          isDisabled={saving}
          onPress={() => inputRef.current?.click()}
        >
          Upload your own
        </Button>
      </div>
    </Modal>
  );
}
