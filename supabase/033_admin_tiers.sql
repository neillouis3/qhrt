-- Main admins (tier 0) appoint content admins (tier 1) and can read the activity log.
-- Existing admins become tier 0 so the current account can appoint others.
-- Content admins are tier 1. Members keep admin_tier null.

ALTER TABLE public.user_roles
  ADD COLUMN IF NOT EXISTS admin_tier smallint;

ALTER TABLE public.user_roles
  DROP CONSTRAINT IF EXISTS user_roles_admin_tier_check;

ALTER TABLE public.user_roles
  ADD CONSTRAINT user_roles_admin_tier_check
  CHECK (admin_tier IS NULL OR admin_tier IN (0, 1));

UPDATE public.user_roles
SET admin_tier = 0
WHERE role = 'admin' AND admin_tier IS NULL;

CREATE TABLE IF NOT EXISTS public.admin_activity (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id   UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  action     TEXT NOT NULL,
  summary    TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_activity_created
  ON public.admin_activity (created_at DESC);

ALTER TABLE public.admin_activity ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.admin_activity TO service_role;
