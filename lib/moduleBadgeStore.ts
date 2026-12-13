import { missingRelation } from '@/lib/apiError';
import {
  badgeForModule,
  defaultPresetForSlug,
  inspectBadgeUpload,
  isBadgeHex,
  isBadgeIconScale,
  isBadgePreset,
  isBadgeShape,
  type BadgeIconScale,
  type BadgePreset,
  type BadgeShape,
  type ModuleBadge,
} from '@/lib/moduleBadges';
import { supabaseServer } from '@/lib/supabaseClient';
import type { AvatarMime } from '@/lib/userAvatar';

type BadgeRow = {
  module_id: string;
  preset: string | null;
  mime_type: string | null;
  updated_at: string | null;
  color_from?: string | null;
  color_to?: string | null;
  shape?: string | null;
  icon_scale?: string | null;
};

const BADGE_COLUMNS = 'module_id, preset, mime_type, updated_at, color_from, color_to, shape, icon_scale';
const BADGE_COLUMNS_SHAPE = 'module_id, preset, mime_type, updated_at, color_from, color_to, shape';
const BADGE_COLUMNS_COLORS = 'module_id, preset, mime_type, updated_at, color_from, color_to';
const BADGE_COLUMNS_LEGACY = 'module_id, preset, mime_type, updated_at';

type ModuleRef = { id: string; slug: string };

export type BadgeWriteResult = { badge: ModuleBadge } | { missing: true } | { notFound: true };
export type BadgeImageResult =
  | { mime: AvatarMime; bytes: Buffer }
  | { missing: true }
  | { notFound: true };

function isMissing(error: unknown): boolean {
  return missingRelation(error);
}

function isInvalidId(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && 'code' in error && error.code === '22P02');
}

function missingColumn(error: unknown): boolean {
  if (!error || typeof error !== 'object' || !('code' in error)) return false;
  const code = String(error.code);
  return code === '42703' || code === 'PGRST204';
}

async function moduleById(id: string): Promise<ModuleRef | { missing: true } | { notFound: true }> {
  const { data, error } = await supabaseServer
    .from('learning_modules')
    .select('id, slug')
    .eq('id', id)
    .maybeSingle();
  if (error) {
    if (isInvalidId(error)) return { notFound: true };
    throw error;
  }
  if (!data?.id || !data.slug) return { notFound: true };
  return { id: data.id, slug: data.slug };
}

async function selectBadgeColumns() {
  return [BADGE_COLUMNS, BADGE_COLUMNS_SHAPE, BADGE_COLUMNS_COLORS, BADGE_COLUMNS_LEGACY] as const;
}

async function badgeRow(moduleId: string): Promise<BadgeRow | null | { missing: true }> {
  for (const columns of await selectBadgeColumns()) {
    const { data, error } = await supabaseServer
      .from('module_achievement_badges')
      .select(columns)
      .eq('module_id', moduleId)
      .maybeSingle();
    if (missingColumn(error)) continue;
    if (isMissing(error)) return { missing: true };
    if (error) throw error;
    return (data as BadgeRow | null) ?? null;
  }
  return { missing: true };
}

export async function loadAchievementBadgeRows(
  moduleIds: string[]
): Promise<Map<string, BadgeRow> | { missing: true }> {
  if (moduleIds.length === 0) return new Map();
  for (const columns of await selectBadgeColumns()) {
    const { data, error } = await supabaseServer
      .from('module_achievement_badges')
      .select(columns)
      .in('module_id', moduleIds);
    if (missingColumn(error)) continue;
    if (isMissing(error)) return { missing: true };
    if (error) throw error;
    return new Map(
      ((data ?? []) as unknown as BadgeRow[])
        .filter((row) => typeof row.module_id === 'string')
        .map((row) => [row.module_id, row])
    );
  }
  return { missing: true };
}

async function upsertBadgeRow(rowBody: Record<string, string | null>) {
  let { error } = await supabaseServer.from('module_achievement_badges').upsert(rowBody, { onConflict: 'module_id' });
  if (missingColumn(error) && 'icon_scale' in rowBody) {
    const { icon_scale: _iconScale, ...withoutScale } = rowBody;
    ({ error } = await supabaseServer
      .from('module_achievement_badges')
      .upsert(withoutScale, { onConflict: 'module_id' }));
  }
  if (missingColumn(error) && 'shape' in rowBody) {
    const { shape: _shape, icon_scale: _iconScale, ...withoutShape } = rowBody;
    ({ error } = await supabaseServer
      .from('module_achievement_badges')
      .upsert(withoutShape, { onConflict: 'module_id' }));
  }
  if (missingColumn(error) && ('color_from' in rowBody || 'color_to' in rowBody)) {
    const { color_from: _from, color_to: _to, shape: _shape, icon_scale: _iconScale, ...legacy } = rowBody;
    ({ error } = await supabaseServer.from('module_achievement_badges').upsert(legacy, { onConflict: 'module_id' }));
  }
  return error;
}

export async function saveBadgePreset(
  moduleId: string,
  preset: BadgePreset,
  look?: {
    from?: string | null;
    to?: string | null;
    shape?: BadgeShape | null;
    iconScale?: BadgeIconScale | null;
  }
): Promise<BadgeWriteResult> {
  if (!isBadgePreset(preset)) return { notFound: true };
  const course = await moduleById(moduleId);
  if ('missing' in course || 'notFound' in course) return course;

  const from = isBadgeHex(look?.from) ? look.from : null;
  const to = isBadgeHex(look?.to) ? look.to : null;
  const shape = isBadgeShape(look?.shape) ? look.shape : null;
  const iconScale = isBadgeIconScale(look?.iconScale) ? look.iconScale : null;
  const stamp = new Date().toISOString();
  const rowBody: Record<string, string | null> = { module_id: course.id, preset, updated_at: stamp };
  if (from && to) {
    rowBody.color_from = from;
    rowBody.color_to = to;
  }
  if (shape) rowBody.shape = shape;
  if (iconScale) rowBody.icon_scale = iconScale;
  const error = await upsertBadgeRow(rowBody);
  if (isMissing(error)) return { missing: true };
  if (error) throw error;

  const row = await badgeRow(course.id);
  if (row && 'missing' in row) return row;
  const badge = badgeForModule(course.slug, row);
  return {
    badge: {
      ...badge,
      from: from && !badge.from ? from : badge.from,
      to: to && !badge.to ? to : badge.to,
      shape: shape ?? badge.shape ?? 'circle',
      iconScale: iconScale ?? badge.iconScale ?? 'md',
    },
  };
}

export async function saveBadgeImage(moduleId: string, bytes: Uint8Array): Promise<BadgeWriteResult | { error: string }> {
  const inspected = inspectBadgeUpload(bytes);
  if ('error' in inspected) return inspected;

  const course = await moduleById(moduleId);
  if ('missing' in course || 'notFound' in course) return course;
  const existing = await badgeRow(course.id);
  if (existing && 'missing' in existing) return existing;

  const stamp = new Date().toISOString();
  const { error } = await supabaseServer.from('module_achievement_badges').upsert(
    {
      module_id: course.id,
      preset: isBadgePreset(existing?.preset) ? existing.preset : defaultPresetForSlug(course.slug),
      mime_type: inspected.mime,
      image_base64: Buffer.from(bytes).toString('base64'),
      updated_at: stamp,
    },
    { onConflict: 'module_id' }
  );
  if (isMissing(error)) return { missing: true };
  if (error) throw error;
  const row = await badgeRow(course.id);
  if (row && 'missing' in row) return row;
  return { badge: badgeForModule(course.slug, row) };
}

export async function clearBadgeImage(moduleId: string): Promise<BadgeWriteResult> {
  const course = await moduleById(moduleId);
  if ('missing' in course || 'notFound' in course) return course;

  const stamp = new Date().toISOString();
  const { error } = await supabaseServer
    .from('module_achievement_badges')
    .update({ mime_type: null, image_base64: null, updated_at: stamp })
    .eq('module_id', course.id);
  if (isMissing(error)) return { missing: true };
  if (error) throw error;

  const row = await badgeRow(course.id);
  if (row && 'missing' in row) return row;
  return { badge: badgeForModule(course.slug, row) };
}

export async function readBadgeImage(slug: string): Promise<BadgeImageResult> {
  const moduleResult = await supabaseServer
    .from('learning_modules')
    .select('id')
    .eq('slug', slug)
    .maybeSingle();
  if (moduleResult.error) throw moduleResult.error;
  if (!moduleResult.data?.id) return { notFound: true };

  const { data, error } = await supabaseServer
    .from('module_achievement_badges')
    .select('mime_type, image_base64')
    .eq('module_id', moduleResult.data.id)
    .maybeSingle();
  if (isMissing(error)) return { missing: true };
  if (error) throw error;
  if (typeof data?.image_base64 !== 'string' || !data.image_base64) return { notFound: true };

  const bytes = Buffer.from(data.image_base64, 'base64');
  const inspected = inspectBadgeUpload(bytes);
  if ('error' in inspected) return { notFound: true };
  return { mime: inspected.mime, bytes };
}
