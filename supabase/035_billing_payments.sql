-- Charges that did not become access: failed payments and refunds.
-- Successful access still lives on billing_entitlements.

CREATE TABLE IF NOT EXISTS public.billing_payments (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  offer_key    TEXT NOT NULL,
  amount_cents INTEGER NOT NULL DEFAULT 0,
  status       TEXT NOT NULL CHECK (status IN ('failed', 'refunded')),
  source       TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  receipt_sent_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_billing_payments_user
  ON public.billing_payments (user_id, created_at DESC);

ALTER TABLE public.billing_payments ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.billing_payments TO service_role;
