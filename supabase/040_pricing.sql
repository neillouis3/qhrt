-- Admin-controlled pricing. The offer catalog in code stays the source of what
-- each offer unlocks; overrides change price, copy, and whether it is on sale.

CREATE TABLE IF NOT EXISTS public.offer_overrides (
  offer_key   TEXT PRIMARY KEY,
  price_cents INTEGER CHECK (price_cents IS NULL OR price_cents >= 0),
  active      BOOLEAN NOT NULL DEFAULT true,
  title       TEXT,
  summary     TEXT,
  badge       TEXT,
  featured    BOOLEAN,
  updated_by  UUID REFERENCES auth.users (id) ON DELETE SET NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.offer_overrides ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.offer_overrides TO service_role;

CREATE TABLE IF NOT EXISTS public.promo_codes (
  code             TEXT PRIMARY KEY CHECK (code = upper(code) AND length(code) BETWEEN 3 AND 32),
  description      TEXT NOT NULL DEFAULT '',
  percent_off      INTEGER CHECK (percent_off IS NULL OR percent_off BETWEEN 1 AND 100),
  amount_off_cents INTEGER CHECK (amount_off_cents IS NULL OR amount_off_cents > 0),
  offer_keys       TEXT[] NOT NULL DEFAULT '{}',
  max_redemptions  INTEGER CHECK (max_redemptions IS NULL OR max_redemptions > 0),
  expires_at       TIMESTAMPTZ,
  active           BOOLEAN NOT NULL DEFAULT true,
  created_by       UUID REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((percent_off IS NULL) <> (amount_off_cents IS NULL))
);

ALTER TABLE public.promo_codes ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.promo_codes TO service_role;

-- One row per completed purchase that used a code. `ref` is the checkout or
-- transaction id, so the success page and the webhook do not count it twice.
CREATE TABLE IF NOT EXISTS public.promo_redemptions (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code           TEXT NOT NULL REFERENCES public.promo_codes (code) ON DELETE CASCADE,
  user_id        UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  offer_key      TEXT NOT NULL,
  amount_cents   INTEGER NOT NULL DEFAULT 0,
  discount_cents INTEGER NOT NULL DEFAULT 0,
  ref            TEXT NOT NULL UNIQUE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (code, user_id)
);

CREATE INDEX IF NOT EXISTS idx_promo_redemptions_code ON public.promo_redemptions (code);

ALTER TABLE public.promo_redemptions ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.promo_redemptions TO service_role;
