-- Down migration for 029_module_badge_gradient.sql

ALTER TABLE public.module_achievement_badges
  DROP CONSTRAINT IF EXISTS module_achievement_badges_color_from_check;

ALTER TABLE public.module_achievement_badges
  DROP CONSTRAINT IF EXISTS module_achievement_badges_color_to_check;

ALTER TABLE public.module_achievement_badges
  DROP COLUMN IF EXISTS color_from,
  DROP COLUMN IF EXISTS color_to;
