-- Review queue for public submissions: testimonials wait for approval,
-- and FAQ questions can be answered or archived from admin.

ALTER TABLE public.testimonials
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES auth.users (id) ON DELETE SET NULL;

ALTER TABLE public.testimonials
  DROP CONSTRAINT IF EXISTS testimonials_status_check;
ALTER TABLE public.testimonials
  ADD CONSTRAINT testimonials_status_check CHECK (status IN ('pending', 'approved', 'hidden'));

UPDATE public.testimonials SET status = 'approved' WHERE published = true AND status = 'pending';

ALTER TABLE public.testimonials ALTER COLUMN published SET DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_testimonials_status_created
  ON public.testimonials (status, created_at DESC);

ALTER TABLE public.faq_questions
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'new',
  ADD COLUMN IF NOT EXISTS answer TEXT,
  ADD COLUMN IF NOT EXISTS answered_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS answered_by UUID REFERENCES auth.users (id) ON DELETE SET NULL;

ALTER TABLE public.faq_questions
  DROP CONSTRAINT IF EXISTS faq_questions_status_check;
ALTER TABLE public.faq_questions
  ADD CONSTRAINT faq_questions_status_check CHECK (status IN ('new', 'answered', 'archived'));
