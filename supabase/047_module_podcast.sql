-- Modules an admin has marked as podcast-ready. Members can play them on /listen.
ALTER TABLE public.learning_modules
  ADD COLUMN IF NOT EXISTS podcast_enabled BOOLEAN NOT NULL DEFAULT false;
