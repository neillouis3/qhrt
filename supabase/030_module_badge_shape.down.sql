-- Down migration for 030_module_badge_shape.sql

ALTER TABLE public.module_achievement_badges
  DROP CONSTRAINT IF EXISTS module_achievement_badges_shape_check;

ALTER TABLE public.module_achievement_badges
  DROP COLUMN IF EXISTS shape;
