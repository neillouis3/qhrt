drop index if exists public.module_lessons_draft_publish_at_idx;
drop index if exists public.module_lessons_publish_at_idx;
drop index if exists public.learning_modules_publish_at_idx;

alter table public.module_lessons
  drop column if exists draft_publish_at,
  drop column if exists draft_saved_at,
  drop column if exists draft,
  drop column if exists publish_at;

alter table public.learning_modules
  drop column if exists publish_at;
