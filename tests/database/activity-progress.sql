-- Uses the two test accounts created by muse.sql in the disposable CI database.
\set ON_ERROR_STOP on
\ir ../../supabase/migrations/20261202000000_activity_progress.sql
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
insert into public.activity_progress(user_id, client_id, subject_client_id, next_step)
values (auth.uid(), 'entry', 'books', 'Chapter 13')
on conflict (user_id, client_id) do update set next_step = excluded.next_step;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
do $$
begin
  if has_table_privilege(current_user, 'public.activity_progress', 'TRUNCATE') then
    raise exception 'Authenticated role can truncate progress history';
  end if;
  if exists(select 1 from public.activity_progress) then raise exception 'Another user can read progress'; end if;
  update public.activity_progress set next_step = 'Changed' where client_id = 'entry';
  if found then raise exception 'Another user can edit progress'; end if;
  begin
    insert into public.activity_progress(user_id, client_id, subject_client_id, next_step)
    values ('00000000-0000-0000-0000-000000000001', 'foreign', 'books', 'Page 5');
    raise exception 'Cross-account insert succeeded';
  exception when insufficient_privilege then null;
  end;
  insert into public.activity_progress(user_id, client_id, subject_client_id, next_step)
  values (auth.uid(), 'entry', 'books', 'Page 5');
  begin
    update public.activity_progress set next_step = '  ', stopped_at = '';
    raise exception 'Blank location accepted';
  exception when check_violation then null;
  end;
end $$;
set local role anon;
do $$
begin
  begin
    perform client_id from public.activity_progress;
    raise exception 'Anonymous read succeeded';
  exception when insufficient_privilege then null;
  end;
end $$;
rollback;
\echo 'PASS: activity progress account isolation, anonymous denial and content constraints'
