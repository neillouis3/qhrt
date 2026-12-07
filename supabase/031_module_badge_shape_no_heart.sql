-- Drop the heart badge silhouette.
-- Run after supabase/030_module_badge_shape.sql. Safe to re-run.

UPDATE public.module_achievement_badges
SET shape = 'circle'
WHERE shape = 'heart';

ALTER TABLE public.module_achievement_badges
  DROP CONSTRAINT IF EXISTS module_achievement_badges_shape_check;

ALTER TABLE public.module_achievement_badges
  ADD CONSTRAINT module_achievement_badges_shape_check
  CHECK (shape IS NULL OR shape IN ('circle', 'star', 'stamp'));
