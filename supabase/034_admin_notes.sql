-- Private notes a main admin keeps on a member account.
-- Members have no policy, so they cannot read these rows.

CREATE TABLE IF NOT EXISTS public.admin_notes (
  user_id    UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  body       TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by UUID REFERENCES auth.users (id) ON DELETE SET NULL
);

ALTER TABLE public.admin_notes ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.admin_notes TO service_role;
