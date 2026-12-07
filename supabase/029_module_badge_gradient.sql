-- Store a custom gradient on an achievement badge.
-- Run after supabase/025_module_achievement_badges.sql. Safe to re-run.

ALTER TABLE public.module_achievement_badges
  ADD COLUMN IF NOT EXISTS color_from TEXT,
  ADD COLUMN IF NOT EXISTS color_to TEXT;

ALTER TABLE public.module_achievement_badges
  DROP CONSTRAINT IF EXISTS module_achievement_badges_color_from_check;

ALTER TABLE public.module_achievement_badges
  ADD CONSTRAINT module_achievement_badges_color_from_check
  CHECK (color_from IS NULL OR color_from ~ '^#[0-9A-Fa-f]{6}$');

ALTER TABLE public.module_achievement_badges
  DROP CONSTRAINT IF EXISTS module_achievement_badges_color_to_check;

ALTER TABLE public.module_achievement_badges
  ADD CONSTRAINT module_achievement_badges_color_to_check
  CHECK (color_to IS NULL OR color_to ~ '^#[0-9A-Fa-f]{6}$');
