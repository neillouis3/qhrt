-- Admins pick the icon shown at the start of a Home banner.

ALTER TABLE public.announcements
  ADD COLUMN IF NOT EXISTS icon TEXT NOT NULL DEFAULT 'megaphone';
