-- Down migration for 028_module_badge_presets.sql

UPDATE public.module_achievement_badges
SET preset = 'star'
WHERE preset NOT IN ('star', 'sleep-bed', 'body-arm');

ALTER TABLE public.module_achievement_badges
  DROP CONSTRAINT IF EXISTS module_achievement_badges_preset_check;

ALTER TABLE public.module_achievement_badges
  ADD CONSTRAINT module_achievement_badges_preset_check
  CHECK (preset IN ('star', 'sleep-bed', 'body-arm'));
