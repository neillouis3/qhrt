-- Two-way support conversations. Each support_messages row is a thread whose
-- `message` is the opening note; everything after it lives in support_replies.

CREATE TABLE IF NOT EXISTS public.support_replies (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id  UUID NOT NULL REFERENCES public.support_messages (id) ON DELETE CASCADE,
  author_id   UUID REFERENCES auth.users (id) ON DELETE SET NULL,
  author_role TEXT NOT NULL CHECK (author_role IN ('member', 'admin')),
  body        TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 4000),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_support_replies_message
  ON public.support_replies (message_id, created_at);

ALTER TABLE public.support_messages
  ADD COLUMN IF NOT EXISTS last_activity_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS member_read_at   TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS admin_read_at    TIMESTAMPTZ;

-- Earlier single replies become the first admin reply in each thread.
INSERT INTO public.support_replies (message_id, author_id, author_role, body, created_at)
SELECT m.id, m.replied_by, 'admin', m.admin_reply, COALESCE(m.replied_at, m.created_at)
FROM public.support_messages m
WHERE m.admin_reply IS NOT NULL
  AND length(trim(m.admin_reply)) > 0
  AND NOT EXISTS (SELECT 1 FROM public.support_replies r WHERE r.message_id = m.id);

UPDATE public.support_messages
SET last_activity_at = COALESCE(replied_at, created_at)
WHERE last_activity_at IS NULL;

ALTER TABLE public.support_messages ALTER COLUMN last_activity_at SET DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_support_messages_activity
  ON public.support_messages (last_activity_at DESC);

ALTER TABLE public.support_replies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members read replies in their own threads" ON public.support_replies;
CREATE POLICY "Members read replies in their own threads"
  ON public.support_replies FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.support_messages m
      WHERE m.id = support_replies.message_id AND m.user_id = auth.uid()
    )
  );

GRANT SELECT ON public.support_replies TO authenticated;
GRANT ALL ON public.support_replies TO service_role;

-- Support replies reach the member through the notification bell (041).
-- `kind` keeps them out of the admin broadcast history.
ALTER TABLE IF EXISTS public.notifications
  ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'broadcast';
