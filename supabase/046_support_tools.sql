-- Support tools: assign a conversation to an admin, and saved replies.

alter table public.support_messages
  add column if not exists assigned_to uuid references auth.users (id) on delete set null,
  add column if not exists assigned_at timestamptz;

create index if not exists support_messages_assigned_to_idx
  on public.support_messages (assigned_to)
  where assigned_to is not null;

create table if not exists public.support_saved_replies (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 80),
  body text not null check (char_length(body) between 1 and 2000),
  use_count integer not null default 0,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists support_saved_replies_title_idx
  on public.support_saved_replies (lower(title));

alter table public.support_saved_replies enable row level security;

grant all on public.support_saved_replies to service_role;
