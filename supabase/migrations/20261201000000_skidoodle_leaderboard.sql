-- Ski Doodle leaderboard: arcade profiles (3 initials + 6-digit PIN), runs,
-- per-picture top-3 boards and the Yeti Hall of Shame.
--
-- Security model:
--  * Tables have RLS enabled with NO policies and no grants to anon/authenticated,
--    so the browser cannot read or write them directly.
--  * All access goes through SECURITY DEFINER functions with an empty search_path.
--  * PINs are stored only as bcrypt hashes (pgcrypto). 5 wrong PINs lock the
--    initials for 10 minutes. Runs are rate-limited per player.
--  * Scores are client-reported for now; server-side replay validation of the
--    deterministic input log is planned for Phase 3 (DECISIONS D-007).

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.skidoodle_players (
  id bigint generated always as identity primary key,
  initials text not null unique check (initials ~ '^[A-Z]{3}$'),
  pin_hash text not null,
  yeti_hits integer not null default 0,
  rounds integer not null default 0,
  finishes integer not null default 0,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  last_run_at timestamptz,
  created_at timestamptz not null default now()
);
comment on table public.skidoodle_players is 'Ski Doodle arcade profiles (3 initials + bcrypt PIN hash) and lifetime stats. Access only via skidoodle_* functions.';

create table if not exists public.skidoodle_runs (
  id bigint generated always as identity primary key,
  player_id bigint not null references public.skidoodle_players (id) on delete cascade,
  template_id text not null check (template_id ~ '^[a-z0-9-]{1,40}$'),
  finished boolean not null,
  time_ms integer check (time_ms between 1000 and 600000),
  accuracy real not null check (accuracy between 0 and 1),
  yeti_hits integer not null default 0 check (yeti_hits between 0 and 50),
  seed integer,
  created_at timestamptz not null default now(),
  check (not finished or time_ms is not null)
);
comment on table public.skidoodle_runs is 'Ski Doodle rounds played (one row per round). Access only via skidoodle_* functions.';

create index if not exists skidoodle_runs_board_idx
  on public.skidoodle_runs (template_id, player_id) where finished;
create index if not exists skidoodle_runs_player_idx on public.skidoodle_runs (player_id);

alter table public.skidoodle_players enable row level security;
alter table public.skidoodle_runs enable row level security;
revoke all on public.skidoodle_players, public.skidoodle_runs from anon, authenticated;

-- Verify initials + PIN; returns the player id, or NULL for a wrong PIN (after counting
-- the failed attempt). Raises 'locked' or 'invalid'.
create or replace function public.skidoodle_auth(p_initials text, p_pin text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.skidoodle_players;
begin
  if p_initials !~ '^[A-Z]{3}$' or p_pin !~ '^[0-9]{6}$' then
    raise exception 'invalid';
  end if;
  select * into v from public.skidoodle_players where initials = p_initials for update;
  if not found then
    return null;
  end if;
  if v.locked_until is not null and v.locked_until > now() then
    raise exception 'locked';  -- no state to keep, so raising is fine
  end if;
  if v.pin_hash <> extensions.crypt(p_pin, v.pin_hash) then
    update public.skidoodle_players
      set failed_attempts = failed_attempts + 1,
          locked_until = case when failed_attempts + 1 >= 5 then now() + interval '10 minutes' else null end
      where id = v.id;
    return null;
  end if;
  update public.skidoodle_players set failed_attempts = 0, locked_until = null where id = v.id;
  return v.id;
end;
$$;
revoke all on function public.skidoodle_auth(text, text) from public, anon, authenticated;

-- Sign in, or claim the initials if nobody has them yet.
create or replace function public.skidoodle_login(p_initials text, p_pin text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id bigint;
  v public.skidoodle_players;
begin
  if p_initials !~ '^[A-Z]{3}$' or p_pin !~ '^[0-9]{6}$' then
    raise exception 'invalid';
  end if;
  if not exists (select 1 from public.skidoodle_players where initials = p_initials) then
    insert into public.skidoodle_players (initials, pin_hash)
      values (p_initials, extensions.crypt(p_pin, extensions.gen_salt('bf')))
      on conflict (initials) do nothing;
    if found then
      return json_build_object('status', 'created', 'yeti_hits', 0, 'rounds', 0, 'finishes', 0);
    end if;
  end if;
  v_id := public.skidoodle_auth(p_initials, p_pin);
  if v_id is null then
    -- Return (not raise) so the failed-attempt counter is committed.
    return json_build_object('error', 'wrong_pin');
  end if;
  select * into v from public.skidoodle_players where id = v_id;
  return json_build_object('status', 'ok', 'yeti_hits', v.yeti_hits, 'rounds', v.rounds, 'finishes', v.finishes);
end;
$$;

-- Leaderboards for one picture: best run per player, top 3 fastest and top 3 most accurate.
create or replace function public.skidoodle_leaderboard(p_template text)
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'fastest', (
      select coalesce(json_agg(row_to_json(f)), '[]'::json) from (
        select initials, time_ms, accuracy from (
          select distinct on (r.player_id) p.initials, r.time_ms, r.accuracy
          from public.skidoodle_runs r join public.skidoodle_players p on p.id = r.player_id
          where r.template_id = p_template and r.finished
          order by r.player_id, r.time_ms asc, r.accuracy desc
        ) best order by time_ms asc, accuracy desc limit 3
      ) f
    ),
    'accurate', (
      select coalesce(json_agg(row_to_json(a)), '[]'::json) from (
        select initials, time_ms, accuracy from (
          select distinct on (r.player_id) p.initials, r.time_ms, r.accuracy
          from public.skidoodle_runs r join public.skidoodle_players p on p.id = r.player_id
          where r.template_id = p_template and r.finished
          order by r.player_id, r.accuracy desc, r.time_ms asc
        ) best order by accuracy desc, time_ms asc limit 3
      ) a
    )
  );
$$;

-- Record a run and return the player's place on that picture's boards.
create or replace function public.skidoodle_submit_run(
  p_initials text, p_pin text, p_template text, p_finished boolean,
  p_time_ms integer, p_accuracy real, p_yeti_hits integer, p_seed integer
)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id bigint;
  v_last timestamptz;
  v_prev_fast integer;
  v_prev_acc real;
  v_board json;
  v_fast_rank integer;
  v_acc_rank integer;
begin
  v_id := public.skidoodle_auth(p_initials, p_pin);
  if v_id is null then
    return json_build_object('error', 'wrong_pin');
  end if;
  select last_run_at into v_last from public.skidoodle_players where id = v_id;
  if v_last is not null and v_last > now() - interval '3 seconds' then
    raise exception 'too_fast';
  end if;

  select min(time_ms) into v_prev_fast from public.skidoodle_runs
    where player_id = v_id and template_id = p_template and finished;
  select max(accuracy) into v_prev_acc from public.skidoodle_runs
    where player_id = v_id and template_id = p_template and finished;

  insert into public.skidoodle_runs (player_id, template_id, finished, time_ms, accuracy, yeti_hits, seed)
    values (v_id, p_template, p_finished, case when p_finished then p_time_ms else null end,
            p_accuracy, coalesce(p_yeti_hits, 0), p_seed);

  update public.skidoodle_players
    set rounds = rounds + 1,
        finishes = finishes + case when p_finished then 1 else 0 end,
        yeti_hits = yeti_hits + coalesce(p_yeti_hits, 0),
        last_run_at = now()
    where id = v_id;

  v_board := public.skidoodle_leaderboard(p_template);
  select ord into v_fast_rank from json_array_elements(v_board->'fastest') with ordinality as e(val, ord)
    where val->>'initials' = p_initials;
  select ord into v_acc_rank from json_array_elements(v_board->'accurate') with ordinality as e(val, ord)
    where val->>'initials' = p_initials;

  return json_build_object(
    'fast_rank', v_fast_rank,
    'acc_rank', v_acc_rank,
    'new_fast_best', p_finished and (v_prev_fast is null or p_time_ms < v_prev_fast),
    'new_acc_best', p_finished and (v_prev_acc is null or p_accuracy > v_prev_acc)
  );
end;
$$;

-- All-time Yeti Hall of Shame.
create or replace function public.skidoodle_yeti_shame()
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(json_agg(row_to_json(s)), '[]'::json) from (
    select initials, yeti_hits from public.skidoodle_players
    where yeti_hits > 0 order by yeti_hits desc, initials limit 10
  ) s;
$$;

revoke all on function public.skidoodle_login(text, text) from public;
revoke all on function public.skidoodle_leaderboard(text) from public;
revoke all on function public.skidoodle_submit_run(text, text, text, boolean, integer, real, integer, integer) from public;
revoke all on function public.skidoodle_yeti_shame() from public;
grant execute on function public.skidoodle_login(text, text) to anon, authenticated;
grant execute on function public.skidoodle_leaderboard(text) to anon, authenticated;
grant execute on function public.skidoodle_submit_run(text, text, text, boolean, integer, real, integer, integer) to anon, authenticated;
grant execute on function public.skidoodle_yeti_shame() to anon, authenticated;
