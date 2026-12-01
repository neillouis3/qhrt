ALTER TABLE public.faq_questions
  DROP CONSTRAINT IF EXISTS faq_questions_status_check,
  DROP COLUMN IF EXISTS answered_by,
  DROP COLUMN IF EXISTS answered_at,
  DROP COLUMN IF EXISTS answer,
  DROP COLUMN IF EXISTS status;

DROP INDEX IF EXISTS public.idx_testimonials_status_created;

ALTER TABLE public.testimonials ALTER COLUMN published SET DEFAULT true;

ALTER TABLE public.testimonials
  DROP CONSTRAINT IF EXISTS testimonials_status_check,
  DROP COLUMN IF EXISTS reviewed_by,
  DROP COLUMN IF EXISTS reviewed_at,
  DROP COLUMN IF EXISTS status;
