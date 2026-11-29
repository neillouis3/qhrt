-- ============================================================================
-- QHRT — module completions
--
-- One row each time a member finishes a module, so retakes can be counted.
-- module_lesson_completions keeps only the first finish per lesson; this table
-- records every full pass. Existing certificates are backfilled as one pass.
-- Run after supabase/026_module_certificates.sql. Safe to re-run.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.module_completions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  module_id UUID NOT NULL REFERENCES public.learning_modules (id) ON DELETE CASCADE,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_module_completions_user_module
  ON public.module_completions (user_id, module_id, completed_at DESC);

ALTER TABLE public.module_completions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own module completions" ON public.module_completions;
CREATE POLICY "Users can view own module completions"
  ON public.module_completions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

GRANT SELECT ON public.module_completions TO authenticated;
GRANT ALL ON public.module_completions TO service_role;

INSERT INTO public.module_completions (user_id, module_id, completed_at)
SELECT c.user_id, c.module_id, c.earned_at
FROM public.module_certificates c
WHERE NOT EXISTS (
  SELECT 1 FROM public.module_completions m
  WHERE m.user_id = c.user_id AND m.module_id = c.module_id
);
