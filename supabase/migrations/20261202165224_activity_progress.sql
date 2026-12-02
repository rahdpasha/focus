-- Client IDs are the same durable, per-user IDs used by offline sessions and routines.
create table public.activity_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id text not null check (length(client_id) > 0),
  subject_client_id text not null check (length(subject_client_id) > 0),
  routine_item_client_id text,
  session_client_id text,
  stopped_at text not null default '' check (length(stopped_at) <= 300),
  next_step text not null default '' check (length(next_step) <= 300),
  note text not null default '' check (length(note) <= 1000),
  created_at timestamptz not null default now(),
  primary key (user_id, client_id),
  check (length(trim(stopped_at)) > 0 or length(trim(next_step)) > 0)
);
create index activity_progress_history on public.activity_progress
  (user_id, subject_client_id, routine_item_client_id, created_at desc);
alter table public.activity_progress enable row level security;
revoke all on public.activity_progress from public, anon, authenticated;
grant select, insert, update, delete on public.activity_progress to authenticated;
create policy own_activity_progress on public.activity_progress
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.activity_progress;
  end if;
end $$;
