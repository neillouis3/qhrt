-- Store how large the icon sits on an achievement badge.
-- Run after supabase/031_module_badge_shape_no_heart.sql. Safe to re-run.

ALTER TABLE public.module_achievement_badges
  ADD COLUMN IF NOT EXISTS icon_scale TEXT;

ALTER TABLE public.module_achievement_badges
  DROP CONSTRAINT IF EXISTS module_achievement_badges_icon_scale_check;

ALTER TABLE public.module_achievement_badges
  ADD CONSTRAINT module_achievement_badges_icon_scale_check
  CHECK (icon_scale IS NULL OR icon_scale IN ('sm', 'md', 'lg'));
