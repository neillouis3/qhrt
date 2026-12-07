-- Widen the achievement badge choices.
-- Run after supabase/025_module_achievement_badges.sql. Safe to re-run.

ALTER TABLE public.module_achievement_badges
  DROP CONSTRAINT IF EXISTS module_achievement_badges_preset_check;

ALTER TABLE public.module_achievement_badges
  ADD CONSTRAINT module_achievement_badges_preset_check
  CHECK (preset IN ('star', 'sleep-bed', 'body-arm', 'heart', 'leaf', 'sun', 'moon', 'book', 'mind'));
