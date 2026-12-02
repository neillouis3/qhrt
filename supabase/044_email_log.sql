-- Every member email QHRT sends. `dedupe_key` stops the same email going out
-- twice (a payment confirmed by both the redirect and the webhook, a reminder
-- for the same quiet stretch, a certificate for the same module).

CREATE TABLE IF NOT EXISTS public.email_log (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID REFERENCES auth.users (id) ON DELETE SET NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('welcome', 'receipt', 'reply', 'certificate', 'reminder')),
  dedupe_key  TEXT NOT NULL UNIQUE,
  recipient   TEXT,
  subject     TEXT,
  status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'skipped', 'failed')),
  detail      TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at     TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_email_log_user_created
  ON public.email_log (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_email_log_kind_created
  ON public.email_log (kind, created_at DESC);

ALTER TABLE public.email_log ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.email_log TO service_role;
