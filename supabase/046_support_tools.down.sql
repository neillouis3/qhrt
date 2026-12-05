drop table if exists public.support_saved_replies;

drop index if exists public.support_messages_assigned_to_idx;

alter table public.support_messages
  drop column if exists assigned_at,
  drop column if exists assigned_to;
