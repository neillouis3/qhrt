-- ============================================================================
-- QHRT — course achievement badges
--
-- One badge configuration per course. A preset icon is the fallback.
-- An optional image replaces that icon on earned achievements.
-- Run after supabase/010_learning_modules.sql. Safe to re-run.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.module_achievement_badges (
  module_id UUID PRIMARY KEY REFERENCES public.learning_modules(id) ON DELETE CASCADE,
  preset TEXT NOT NULL DEFAULT 'star'
    CHECK (preset IN ('star', 'sleep-bed', 'body-arm', 'heart', 'leaf', 'sun', 'moon', 'book', 'mind')),
  mime_type TEXT
    CHECK (mime_type IS NULL OR mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  image_base64 TEXT
    CHECK (image_base64 IS NULL OR char_length(image_base64) <= 600000),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (
    (mime_type IS NULL AND image_base64 IS NULL)
    OR (mime_type IS NOT NULL AND image_base64 IS NOT NULL)
  )
);

ALTER TABLE public.module_achievement_badges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can view course badges" ON public.module_achievement_badges;
CREATE POLICY "Authenticated can view course badges"
  ON public.module_achievement_badges FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Admin full access on course badges" ON public.module_achievement_badges;
CREATE POLICY "Admin full access on course badges"
  ON public.module_achievement_badges FOR ALL
  TO authenticated
  USING (EXISTS (SELECT 1 FROM user_roles WHERE user_roles.user_id = auth.uid() AND user_roles.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM user_roles WHERE user_roles.user_id = auth.uid() AND user_roles.role = 'admin'));

GRANT SELECT ON public.module_achievement_badges TO authenticated;
GRANT ALL ON public.module_achievement_badges TO service_role;

INSERT INTO public.module_achievement_badges (module_id, preset)
SELECT id, 'sleep-bed'
FROM public.learning_modules
WHERE slug = 'sleep' OR title = 'Sleep'
ON CONFLICT (module_id) DO UPDATE
SET preset = EXCLUDED.preset,
    updated_at = now()
WHERE public.module_achievement_badges.preset IS DISTINCT FROM EXCLUDED.preset;

INSERT INTO public.module_achievement_badges (module_id, preset)
SELECT id, 'body-arm'
FROM public.learning_modules
WHERE slug IN ('body-composition', 'body-comp')
   OR title ILIKE 'Body Composition%'
ON CONFLICT (module_id) DO UPDATE
SET preset = EXCLUDED.preset,
    updated_at = now()
WHERE public.module_achievement_badges.preset IS DISTINCT FROM EXCLUDED.preset;
