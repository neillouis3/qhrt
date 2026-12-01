-- Platform switches the main admin controls without a deploy:
-- maintenance mode, sign-ups, member features, and the Help panel.

CREATE TABLE IF NOT EXISTS public.app_settings (
  key        TEXT PRIMARY KEY,
  value      JSONB NOT NULL,
  updated_by UUID REFERENCES auth.users (id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.app_settings TO service_role;

INSERT INTO public.app_settings (key, value) VALUES
  ('maintenance', '{"enabled": false, "message": ""}'::jsonb),
  ('signups_enabled', 'true'::jsonb),
  ('features', '{"breathe": true, "wind_down": true, "diary": true, "reflection": true, "practice": true}'::jsonb),
  ('support_enabled', 'true'::jsonb)
ON CONFLICT (key) DO NOTHING;
