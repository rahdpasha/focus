-- Existing timed goals retain their precise deadlines. New calendar deadlines
-- stay on the chosen date when the user travels or changes time zones.
alter table public.advanced_goals
  alter column target_minutes drop not null,
  alter column deadline drop not null,
  add column due_on date,
  add column completed_at timestamptz,
  add column routine_item_client_id text,
  add column measure jsonb,
  add constraint advanced_goals_one_deadline check (due_on is null or deadline is null),
  add constraint advanced_goals_measure check (measure is null or (
    target_minutes is null and jsonb_typeof(measure) = 'object'
    and measure ?& array['unit','total']
    and jsonb_typeof(measure->'unit') = 'string'
    and measure->>'unit' in ('chapters','lectures','pages','lessons','videos','exercises','tasks')
    and jsonb_typeof(measure->'total') = 'number' and (measure->>'total')::numeric between 1 and 1000000
    and (measure->>'total')::numeric = trunc((measure->>'total')::numeric)
    and (not (measure ? 'current') or (jsonb_typeof(measure->'current') = 'number'
      and (measure->>'current')::numeric between 0 and 1000000
      and (measure->>'current')::numeric = trunc((measure->>'current')::numeric)))
  ));
alter table public.activity_progress
  add column counts jsonb,
  add constraint activity_progress_counts check (counts is null or (
    jsonb_typeof(counts) = 'object' and counts <> '{}'::jsonb
    and counts - array['chapters','lectures','pages','lessons','videos','exercises','tasks'] = '{}'::jsonb
    and not jsonb_path_exists(counts, '$.* ? (@.type() != "number" || @ < 0 || @ > 1000000 || @ != @.floor())')
  )),
  drop constraint activity_progress_check,
  add constraint activity_progress_location check (
    length(trim(stopped_at)) > 0 or length(trim(next_step)) > 0 or counts is not null
  );
