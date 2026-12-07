import { mimeFromMagicBytes, type AvatarMime } from '@/lib/userAvatar';

export const BADGE_PRESETS = ['star', 'sleep-bed', 'body-arm', 'heart', 'leaf', 'sun', 'moon', 'book', 'mind'] as const;
export type BadgePreset = (typeof BADGE_PRESETS)[number];

export const BADGE_SHAPES = ['circle', 'star', 'stamp'] as const;
export type BadgeShape = (typeof BADGE_SHAPES)[number];

export const BADGE_ICON_SCALES = ['sm', 'md', 'lg'] as const;
export type BadgeIconScale = (typeof BADGE_ICON_SCALES)[number];

export type ModuleBadge = {
  preset: BadgePreset;
  imageUrl: string | null;
  updatedAt: string | null;
  from?: string | null;
  to?: string | null;
  shape?: BadgeShape | null;
  iconScale?: BadgeIconScale | null;
};

export type BadgeLook = {
  preset: BadgePreset;
  from: string;
  to: string;
  shape: BadgeShape;
  iconScale: BadgeIconScale;
};

export const BADGE_MAX_SOURCE_BYTES = 8 * 1024 * 1024;
export const BADGE_MAX_STORED_BYTES = 350_000;
export const BADGE_PIXEL_SIZE = 512;
export const BADGE_SQL_FILE = 'supabase/025_module_achievement_badges.sql';

export const BADGE_SHAPE_LABELS: Record<BadgeShape, string> = {
  circle: 'Circle',
  star: 'Star',
  stamp: 'Stamp',
};

export const BADGE_ICON_SCALE_LABELS: Record<BadgeIconScale, string> = {
  sm: 'Small',
  md: 'Medium',
  lg: 'Large',
};

export const BADGE_ICON_SCALE: Record<BadgeIconScale, number> = {
  sm: 0.7,
  md: 1,
  lg: 1.38,
};

export const BADGE_PRESET_LABELS: Record<BadgePreset, string> = {
  star: 'Star',
  'sleep-bed': 'Bed',
  'body-arm': 'Arm',
  heart: 'Heart',
  leaf: 'Leaf',
  sun: 'Sun',
  moon: 'Moon',
  book: 'Book',
  mind: 'Mind',
};

type BadgeSource = {
  preset?: string | null;
  mime_type?: string | null;
  updated_at?: string | null;
  color_from?: string | null;
  color_to?: string | null;
  shape?: string | null;
  icon_scale?: string | null;
};

export const BADGE_PRESET_COLORS: Record<BadgePreset, { from: string; to: string }> = {
  star: { from: '#c297ff', to: '#f778ba' },
  'sleep-bed': { from: '#58a6ff', to: '#a371f7' },
  'body-arm': { from: '#3fb950', to: '#d4a72c' },
  heart: { from: '#f778ba', to: '#fb7185' },
  leaf: { from: '#3fb950', to: '#0f766e' },
  sun: { from: '#f5c16c', to: '#f97316' },
  moon: { from: '#a371f7', to: '#6366f1' },
  book: { from: '#58a6ff', to: '#1d4ed8' },
  mind: { from: '#2dd4bf', to: '#6366f1' },
};

const STAR_COLORS = [
  { from: '#c297ff', to: '#f778ba' },
  { from: '#58a6ff', to: '#3fb950' },
  { from: '#e3b341', to: '#f85149' },
  { from: '#79c0ff', to: '#a371f7' },
] as const;

export function isBadgeHex(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
}

export function badgeGradient(
  badge: { preset?: string | null; from?: string | null; to?: string | null } | null | undefined,
  title = ''
): { from: string; to: string } {
  if (isBadgeHex(badge?.from) && isBadgeHex(badge?.to)) return { from: badge.from, to: badge.to };
  const preset = isBadgePreset(badge?.preset) ? badge.preset : 'star';
  if (preset === 'star') {
    const index = [...title].reduce((total, character) => total + character.charCodeAt(0), 0);
    return STAR_COLORS[index % STAR_COLORS.length] ?? BADGE_PRESET_COLORS.star;
  }
  return BADGE_PRESET_COLORS[preset];
}

export function isBadgePreset(value: unknown): value is BadgePreset {
  return typeof value === 'string' && (BADGE_PRESETS as readonly string[]).includes(value);
}

export function isBadgeShape(value: unknown): value is BadgeShape {
  return typeof value === 'string' && (BADGE_SHAPES as readonly string[]).includes(value);
}

export function badgeShapeOf(value: unknown): BadgeShape {
  return isBadgeShape(value) ? value : 'circle';
}

export function isBadgeIconScale(value: unknown): value is BadgeIconScale {
  return typeof value === 'string' && (BADGE_ICON_SCALES as readonly string[]).includes(value);
}

export function badgeIconScaleOf(value: unknown): BadgeIconScale {
  return isBadgeIconScale(value) ? value : 'md';
}

export function defaultPresetForSlug(slug: string): BadgePreset {
  if (slug === 'sleep') return 'sleep-bed';
  if (slug === 'body-composition' || slug === 'body-comp') return 'body-arm';
  return 'star';
}

export function badgeForModule(slug: string, row?: BadgeSource | null): ModuleBadge {
  const preset = isBadgePreset(row?.preset) ? row.preset : defaultPresetForSlug(slug);
  const updatedAt = typeof row?.updated_at === 'string' && row.updated_at.trim() ? row.updated_at : null;
  const hasImage = Boolean(row?.mime_type && updatedAt);
  return {
    preset,
    imageUrl: hasImage
      ? `/api/modules/${encodeURIComponent(slug)}/badge?v=${encodeURIComponent(updatedAt ?? '')}`
      : null,
    updatedAt,
    from: isBadgeHex(row?.color_from) ? row.color_from : null,
    to: isBadgeHex(row?.color_to) ? row.color_to : null,
    shape: badgeShapeOf(row?.shape),
    iconScale: badgeIconScaleOf(row?.icon_scale),
  };
}

export function badgeArtKind(badge: Pick<ModuleBadge, 'preset' | 'imageUrl'>): 'custom' | BadgePreset {
  return badge.imageUrl ? 'custom' : badge.preset;
}

export function inspectBadgeUpload(bytes: Uint8Array, size = bytes.length): { mime: AvatarMime } | { error: string } {
  if (size <= 0 || bytes.length === 0) return { error: 'Choose an image to upload.' };
  if (size > BADGE_MAX_STORED_BYTES || bytes.length > BADGE_MAX_STORED_BYTES) {
    return { error: 'That image is too large. Try a smaller image.' };
  }
  const mime = mimeFromMagicBytes(bytes);
  if (!mime) return { error: 'Use a JPEG, PNG, or WebP image.' };
  return { mime };
}
