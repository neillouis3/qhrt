-- Down migration for 032_module_badge_icon_scale.sql

ALTER TABLE public.module_achievement_badges
  DROP CONSTRAINT IF EXISTS module_achievement_badges_icon_scale_check;

ALTER TABLE public.module_achievement_badges
  DROP COLUMN IF EXISTS icon_scale;
