-- Run after the activity progress contract in a disposable database.
\set ON_ERROR_STOP on
create publication supabase_realtime;
\ir ../../supabase/migrations/20260924153610_advanced_goals_foundation.sql
\ir ../../supabase/migrations/20260924161618_subject_scoped_advanced_goals.sql
insert into public.advanced_goals(user_id,client_id,title,target_minutes,deadline,priority)
values ('00000000-0000-0000-0000-000000000001','timed','Legacy timed goal',100,'2026-12-31 16:00Z','medium');
\ir ../../supabase/migrations/20261204000000_flexible_goal_tracking.sql
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
insert into public.advanced_goals(user_id,client_id,title,priority) values(auth.uid(),'free','Undated goal','low');
insert into public.advanced_goals(user_id,client_id,title,priority,due_on,subject_client_id,routine_item_client_id,measure)
values(auth.uid(),'book','Finish reading','medium','2026-12-11','books','atomic','{"unit":"chapters","total":20}');
insert into public.activity_progress(user_id,client_id,subject_client_id,routine_item_client_id,counts)
values(auth.uid(),'stop','books','atomic','{"chapters":12}')
on conflict(user_id,client_id) do update set counts=excluded.counts;
do $$
begin
  if not exists(select 1 from public.advanced_goals where client_id='timed' and target_minutes=100 and deadline='2026-12-31 16:00Z' and due_on is null)
    then raise exception 'Migration changed an existing goal'; end if;
  update public.advanced_goals set due_on='2027-01-04', status='completed', completed_at=now() where client_id='book';
  if not found then raise exception 'Owner could not edit'; end if;
  if not exists(select 1 from public.activity_progress where counts->>'chapters'='12') then raise exception 'Count lost'; end if;
  begin
    update public.activity_progress set counts='{"chapters":-1}';
    raise exception 'Negative count accepted';
  exception when check_violation then null; end;
  begin
    update public.activity_progress set counts='{}';
    raise exception 'Empty checkpoint accepted';
  exception when check_violation then null; end;
  begin
    update public.advanced_goals set target_minutes=25 where client_id='book';
    raise exception 'Two measurements accepted';
  exception when check_violation then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$
begin
  if exists(select 1 from public.advanced_goals) or exists(select 1 from public.activity_progress) then
    raise exception 'Another account can see goals or progress'; end if;
  update public.advanced_goals set status='active' where client_id='book';
  if found then raise exception 'Another account can reopen a goal'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$
begin
  if not exists(select 1 from public.advanced_goals g join public.activity_progress a
    on a.user_id=g.user_id and a.subject_client_id=g.subject_client_id and a.routine_item_client_id=g.routine_item_client_id
    where g.client_id='book' and g.status='completed' and g.due_on='2027-01-04' and g.measure->>'total'='20'
      and a.counts->>'chapters'='12') then raise exception 'Returning account lost its goal or progress'; end if;
end $$;
rollback;
