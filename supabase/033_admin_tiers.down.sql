DROP TABLE IF EXISTS public.admin_activity;

ALTER TABLE public.user_roles DROP CONSTRAINT IF EXISTS user_roles_admin_tier_check;
ALTER TABLE public.user_roles DROP COLUMN IF EXISTS admin_tier;
