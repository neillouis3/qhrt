ALTER TABLE IF EXISTS public.notifications DROP COLUMN IF EXISTS kind;

DROP TABLE IF EXISTS public.support_replies;

DROP INDEX IF EXISTS public.idx_support_messages_activity;

ALTER TABLE public.support_messages
  DROP COLUMN IF EXISTS last_activity_at,
  DROP COLUMN IF EXISTS member_read_at,
  DROP COLUMN IF EXISTS admin_read_at;
