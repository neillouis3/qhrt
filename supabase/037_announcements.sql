-- Banners admins publish on member Home: scheduled, targeted, and dismissible.

CREATE TABLE IF NOT EXISTS public.announcements (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title       TEXT NOT NULL,
  body        TEXT NOT NULL DEFAULT '',
  cta_label   TEXT,
  cta_href    TEXT,
  tone        TEXT NOT NULL DEFAULT 'info' CHECK (tone IN ('info', 'success', 'warning')),
  audience    TEXT NOT NULL DEFAULT 'all' CHECK (audience IN ('all', 'free', 'paid')),
  starts_at   TIMESTAMPTZ,
  ends_at     TIMESTAMPTZ,
  active      BOOLEAN NOT NULL DEFAULT true,
  dismissible BOOLEAN NOT NULL DEFAULT true,
  created_by  UUID REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_announcements_active
  ON public.announcements (active, starts_at, ends_at);

ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.announcements TO service_role;

INSERT INTO public.announcements (title, body, cta_label, cta_href, tone, audience)
SELECT
  'New module: Emotional Resiliency Education',
  'Six short chapters on bouncing back from hard days.',
  'Take a look',
  '/modules/emotional-resiliency',
  'info',
  'all'
WHERE NOT EXISTS (SELECT 1 FROM public.announcements);
