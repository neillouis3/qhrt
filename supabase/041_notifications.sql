-- In-app broadcasts. Recipients are resolved when the admin sends, so an
-- audience like "inactive 30 days" is a snapshot of who matched at that time.

CREATE TABLE IF NOT EXISTS public.notifications (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title      TEXT NOT NULL,
  body       TEXT NOT NULL DEFAULT '',
  href       TEXT,
  audience   TEXT NOT NULL DEFAULT 'all' CHECK (audience IN ('all', 'free', 'paid', 'inactive_30d')),
  created_by UUID REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_created ON public.notifications (created_at DESC);

CREATE TABLE IF NOT EXISTS public.notification_recipients (
  notification_id UUID NOT NULL REFERENCES public.notifications (id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  read_at         TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (notification_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_notification_recipients_user
  ON public.notification_recipients (user_id, created_at DESC);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_recipients ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members read their own notification rows" ON public.notification_recipients;
CREATE POLICY "Members read their own notification rows"
  ON public.notification_recipients FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Members mark their own notifications read" ON public.notification_recipients;
CREATE POLICY "Members mark their own notifications read"
  ON public.notification_recipients FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Members read notifications sent to them" ON public.notifications;
CREATE POLICY "Members read notifications sent to them"
  ON public.notifications FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.notification_recipients r
      WHERE r.notification_id = notifications.id AND r.user_id = auth.uid()
    )
  );

GRANT SELECT ON public.notifications TO authenticated;
GRANT SELECT, UPDATE ON public.notification_recipients TO authenticated;
GRANT ALL ON public.notifications TO service_role;
GRANT ALL ON public.notification_recipients TO service_role;
