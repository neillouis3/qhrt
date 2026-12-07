-- Store the silhouette of an achievement badge.
-- Run after supabase/029_module_badge_gradient.sql. Safe to re-run.

ALTER TABLE public.module_achievement_badges
  ADD COLUMN IF NOT EXISTS shape TEXT;

ALTER TABLE public.module_achievement_badges
  DROP CONSTRAINT IF EXISTS module_achievement_badges_shape_check;

ALTER TABLE public.module_achievement_badges
  ADD CONSTRAINT module_achievement_badges_shape_check
  CHECK (shape IS NULL OR shape IN ('circle', 'star', 'stamp'));
