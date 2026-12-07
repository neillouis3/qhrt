'use client';

import { useRef, type ReactNode } from 'react';
import { Button, ColorArea, ColorField, ColorPicker, ColorSlider, ColorSwatch, Popover } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { InformationCircleIcon, ShuffleIcon } from '@hugeicons/core-free-icons';
import { BadgeMedallion, BadgePresetIcon } from '@/components/user/AchievementBadge';
import {
  BADGE_ICON_SCALE_LABELS,
  BADGE_ICON_SCALES,
  BADGE_PRESET_LABELS,
  BADGE_PRESETS,
  BADGE_SHAPE_LABELS,
  BADGE_SHAPES,
  badgeGradient,
  badgeIconScaleOf,
  badgeShapeOf,
  type BadgeLook,
  type BadgePreset,
  type ModuleBadge,
} from '@/lib/moduleBadges';

function hexFrom(color: string | { toString: (format: 'hex') => string }) {
  const hex = typeof color === 'string' ? color : color.toString('hex');
  return hex.slice(0, 7).toLowerCase();
}

function hslToHex(hue: number, saturation: number, lightness: number) {
  const s = saturation / 100;
  const l = lightness / 100;
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    return l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
  };
  const byte = (value: number) => Math.round(255 * value).toString(16).padStart(2, '0');
  return `#${byte(channel(0))}${byte(channel(8))}${byte(channel(4))}`;
}

function shuffledGradient() {
  const hue = Math.floor(Math.random() * 360);
  const shift = 32 + Math.floor(Math.random() * 48);
  return {
    from: hslToHex(hue, 68, 70),
    to: hslToHex((hue + shift) % 360, 74, 48),
  };
}

export function BadgeInfo() {
  return (
    <Popover>
      <Popover.Trigger
        aria-label="About achievement badges"
        className="grid size-6 place-items-center text-muted hover:text-foreground"
      >
        <HugeiconsIcon icon={InformationCircleIcon} size={16} strokeWidth={1.75} />
      </Popover.Trigger>
      <Popover.Content placement="bottom">
        <Popover.Dialog className="max-w-56 px-3 py-2">
          <p className="text-sm">Members earn this when every chapter is complete.</p>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}

const ICON_SCALE_PX = { sm: 16, md: 22, lg: 30 } as const;

function StudioRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-5">
      <h3 className="w-16 shrink-0 text-sm font-medium">{label}</h3>
      {children}
    </div>
  );
}

function GradientStop({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  return (
    <ColorPicker value={value} onChange={(color) => onChange(hexFrom(color))}>
      <ColorPicker.Trigger className="flex items-center gap-2 bg-transparent p-0 text-sm text-muted shadow-none">
        <ColorSwatch className="size-6" />
        <span>{label}</span>
      </ColorPicker.Trigger>
      <ColorPicker.Popover className="flex w-56 flex-col gap-3 p-3">
        <ColorArea aria-label={`${label} color`} colorSpace="hsb" xChannel="saturation" yChannel="brightness">
          <ColorArea.Thumb />
        </ColorArea>
        <ColorSlider channel="hue" colorSpace="hsb" aria-label={`${label} hue`}>
          <ColorSlider.Track>
            <ColorSlider.Thumb />
          </ColorSlider.Track>
        </ColorSlider>
        <ColorField aria-label={`${label} hex`}>
          <ColorField.Group>
            <ColorField.Prefix>
              <ColorSwatch size="xs" />
            </ColorField.Prefix>
            <ColorField.Input />
          </ColorField.Group>
        </ColorField>
      </ColorPicker.Popover>
    </ColorPicker>
  );
}

export function BadgeStudio({
  title,
  badge,
  uploading = false,
  onChange,
  onUpload,
  onClearImage,
}: {
  title: string;
  badge: ModuleBadge;
  uploading?: boolean;
  onChange: (next: BadgeLook) => void;
  onUpload?: (file: File) => void;
  onClearImage?: () => void;
}) {
  const colors = badgeGradient(badge, title || 'Module');
  const shape = badgeShapeOf(badge.shape);
  const iconScale = badgeIconScaleOf(badge.iconScale);
  const fileRef = useRef<HTMLInputElement>(null);
  const usingImage = Boolean(badge.imageUrl);

  const update = (next: Partial<BadgeLook>) => {
    onChange({
      preset: next.preset ?? badge.preset,
      from: next.from ?? colors.from,
      to: next.to ?? colors.to,
      shape: next.shape ?? shape,
      iconScale: next.iconScale ?? iconScale,
    });
  };

  const pickPreset = (preset: BadgePreset) => {
    update({ preset });
    if (badge.imageUrl) onClearImage?.();
  };

  return (
    <div className="flex flex-col gap-8">
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onUpload?.(file);
          event.target.value = '';
        }}
      />

      <div className="flex flex-wrap items-start gap-8">
        <BadgeMedallion title={title || 'Module'} badge={badge} className="size-24" iconSize={40} />

        <div className="flex min-w-0 flex-1 flex-col gap-4 pt-1">
          <StudioRow label="Shape">
            <div className="flex flex-wrap items-end gap-4">
              {BADGE_SHAPES.map((option) => {
                const selected = shape === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={selected}
                    aria-label={BADGE_SHAPE_LABELS[option]}
                    onClick={() => update({ shape: option })}
                    className="flex flex-col items-center gap-1.5 bg-transparent p-0"
                  >
                    <BadgeMedallion
                      title={title || 'Module'}
                      badge={{ ...badge, shape: option, imageUrl: null }}
                      className={`size-12 ${selected ? '' : 'opacity-40 hover:opacity-80'}`}
                      blank
                      shadow={false}
                    />
                    <span className={`text-xs ${selected ? 'text-foreground' : 'text-muted'}`}>
                      {BADGE_SHAPE_LABELS[option]}
                    </span>
                  </button>
                );
              })}
            </div>
          </StudioRow>

          <StudioRow label="Size">
            <div className="flex items-end gap-5">
              {BADGE_ICON_SCALES.map((option) => {
                const selected = iconScale === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={selected}
                    aria-label={BADGE_ICON_SCALE_LABELS[option]}
                    onClick={() => update({ iconScale: option })}
                    className={`flex flex-col items-center gap-1 bg-transparent p-0 ${
                      selected ? 'text-foreground' : 'text-muted hover:text-foreground'
                    }`}
                  >
                    <span className="grid h-8 place-items-end">
                      <BadgePresetIcon preset={badge.preset} size={ICON_SCALE_PX[option]} />
                    </span>
                    <span className="text-xs">{BADGE_ICON_SCALE_LABELS[option]}</span>
                  </button>
                );
              })}
            </div>
          </StudioRow>

          <StudioRow label="Colors">
            <div className="flex flex-wrap items-center gap-3">
              <GradientStop label="Start" value={colors.from.toLowerCase()} onChange={(from) => update({ from })} />
              <GradientStop label="End" value={colors.to.toLowerCase()} onChange={(to) => update({ to })} />
              <Button
                isIconOnly
                size="sm"
                variant="outline"
                aria-label="Shuffle colors"
                className="rounded-full"
                onPress={() => update(shuffledGradient())}
              >
                <HugeiconsIcon icon={ShuffleIcon} size={16} strokeWidth={1.75} />
              </Button>
            </div>
          </StudioRow>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h3 className="text-sm font-medium">Icon</h3>
          <Button size="sm" variant="secondary" isDisabled={uploading} onPress={() => fileRef.current?.click()}>
            {uploading ? 'Uploading…' : usingImage ? 'Change image' : 'Upload your own'}
          </Button>
        </div>

        {usingImage ? (
          <div className="flex items-center gap-3">
            <BadgeMedallion title={title || 'Module'} badge={badge} className="size-12" iconSize={20} />
            <button
              type="button"
              className="text-sm text-muted hover:text-foreground"
              disabled={uploading}
              onClick={() => onClearImage?.()}
            >
              Remove image
            </button>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {BADGE_PRESETS.map((preset) => {
            const selected = !usingImage && badge.preset === preset;
            return (
              <button
                key={preset}
                type="button"
                aria-label={BADGE_PRESET_LABELS[preset]}
                aria-pressed={selected}
                onClick={() => pickPreset(preset)}
                className={`grid size-11 place-items-center rounded-full ${
                  selected ? 'bg-foreground text-background' : 'bg-default/40 text-foreground hover:bg-default/60'
                }`}
              >
                <BadgePresetIcon preset={preset} />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
