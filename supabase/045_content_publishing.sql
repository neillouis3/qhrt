-- Content drafts and scheduling for modules and chapters.
--
-- A module or chapter is visible to members when is_active is true and
-- publish_at is null or in the past. A future publish_at means "scheduled".
--
-- A live chapter can hold unpublished edits in `draft` (title, description,
-- kind, assessment_id, steps). Members keep seeing the live copy until the
-- draft is published, either now or at draft_publish_at.

alter table public.learning_modules
  add column if not exists publish_at timestamptz;

alter table public.module_lessons
  add column if not exists publish_at timestamptz,
  add column if not exists draft jsonb,
  add column if not exists draft_saved_at timestamptz,
  add column if not exists draft_publish_at timestamptz;

create index if not exists learning_modules_publish_at_idx
  on public.learning_modules (publish_at)
  where publish_at is not null;

create index if not exists module_lessons_publish_at_idx
  on public.module_lessons (publish_at)
  where publish_at is not null;

create index if not exists module_lessons_draft_publish_at_idx
  on public.module_lessons (draft_publish_at)
  where draft_publish_at is not null;
