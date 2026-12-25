-- Blocking a player (23/12/2026): only the one who blocks sees the change.
reset role;
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-4000-8000-0000000019d1', 'block-owner@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000019d2', 'block-player@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000019d3', 'block-other@example.test', 'authenticated', 'authenticated');
create temp table t_ub (team bigint, league bigint, mine bigint) on commit drop;
grant select, insert, update on t_ub to authenticated;

create or replace function pg_temp.ub_error(p_sql text, p_code text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'expected error % but the call succeeded: %', p_code, p_sql;
exception when others then
  if sqlerrm <> p_code then
    raise exception 'expected error %, got %', p_code, sqlerrm;
  end if;
end;
$$;

-- Owner: a team and a league.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000019d1", "role": "authenticated"}';
insert into t_ub (team) select (public.create_team('Bloccata Uno')->'team'->>'id')::bigint;
update t_ub set league = (public.create_league('Lega Bloccata')->>'id')::bigint;

-- Another player blocks the owner through the team; twice counts once.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000019d2", "role": "authenticated"}';
update t_ub set mine = (public.create_team('Bloccatore')->'team'->>'id')::bigint;
select public.block_team((select team from t_ub));
select public.block_team((select team from t_ub));
select pg_temp.ub_error($$select public.block_team((select mine from t_ub))$$, 'cannot block yourself');
select pg_temp.ub_error($$select public.block_team(-1)$$, 'team not found');
do $$
declare
  r t_ub := (select x from t_ub x);
  v jsonb := public.my_blocks();
begin
  if v->'teams' <> jsonb_build_array(r.team) or v->'leagues' <> jsonb_build_array(r.league) then
    raise exception 'check failed: my_blocks %', v;
  end if;
  if (select count(*) from public.user_blocks) <> 1 then raise exception 'check failed: block rows'; end if;
end $$;

-- Blocks are written only through block_team(): no direct insert.
select pg_temp.ub_error($$insert into public.user_blocks (blocker, blocked) values ('00000000-0000-4000-8000-0000000019d2', '00000000-0000-4000-8000-0000000019d3')$$, 'permission denied for table user_blocks');

-- A third player sees nothing blocked and no one else's blocks.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000019d3", "role": "authenticated"}';
do $$ begin
  if public.my_blocks() <> '{"teams": [], "leagues": []}'::jsonb then raise exception 'check failed: other sees blocks'; end if;
  if (select count(*) from public.user_blocks) <> 0 then raise exception 'check failed: other reads blocks'; end if;
end $$;
-- Deleting someone else's block removes nothing.
delete from public.user_blocks;


-- Unblock.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000019d2", "role": "authenticated"}';
do $$ begin
  if (select count(*) from public.user_blocks) <> 1 then raise exception 'check failed: another player removed the block'; end if;
end $$;
select public.unblock_team((select team from t_ub));
do $$ begin
  if public.my_blocks() <> '{"teams": [], "leagues": []}'::jsonb then raise exception 'check failed: still blocked'; end if;
end $$;
reset role;

-- Not signed in: no blocks.
set local role anon;
select pg_temp.ub_error($$select public.block_team(1)$$, 'permission denied for function block_team');
select pg_temp.ub_error($$select public.unblock_team(1)$$, 'permission denied for function unblock_team');
select pg_temp.ub_error($$select public.my_blocks()$$, 'permission denied for function my_blocks');
reset role;

-- A new block also reports the team to the developer (25/12/2026): blocking again after
-- unblocking adds no second report while the first is open; players never read reports;
-- the admin sees it, the push sender is told, and the admin closes it.
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-4000-8000-0000000019d4', 'block-admin@example.test', 'authenticated', 'authenticated');
update public.profiles set role = 'admin' where user_id = '00000000-0000-4000-8000-0000000019d4';
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000019d2", "role": "authenticated"}';
select public.block_team((select team from t_ub));
do $$ begin
  if (select count(*) from public.content_reports) <> 0 then raise exception 'check failed: player reads reports'; end if;
end $$;
select pg_temp.ub_error($$select * from public.moderation_alert()$$, 'permission denied for function moderation_alert');
reset role;
do $$ begin
  if (select count(*) from public.content_reports r
      where r.reporter = '00000000-0000-4000-8000-0000000019d2' and r.reason = 'block' and r.resolved_at is null
        and r.team_id = (select team from t_ub)) <> 1
     or (select count(*) from public.content_reports r where r.reporter = '00000000-0000-4000-8000-0000000019d2') <> 1 then
    raise exception 'check failed: one block report expected';
  end if;
end $$;
create temp table t_ub_alert on commit drop as
  select max(id) as latest from public.content_reports where resolved_at is null;
grant select on t_ub_alert to service_role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000019d4", "role": "authenticated"}';
do $$
declare
  v_team bigint := (select team from t_ub);
  v_row jsonb := (select e from jsonb_array_elements(public.admin_reports()) e where (e->>'team_id')::bigint = v_team);
begin
  if v_row is null or not (v_row->>'block_reported')::boolean or (v_row->>'name_reported')::boolean
     or (v_row->>'photo_reported')::boolean or (v_row->>'reporters')::int <> 1 then
    raise exception 'check failed: admin view of the block: %', v_row;
  end if;
end $$;
reset role;

set local role service_role;
do $$ begin
  if not exists (
    select 1 from public.moderation_alert() a
    where a.user_id = '00000000-0000-4000-8000-0000000019d4' and a.latest_report = (select latest from t_ub_alert) and a.open_reports >= 1
  ) then
    raise exception 'check failed: moderation alert';
  end if;
end $$;
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000019d4", "role": "authenticated"}';
select public.admin_moderate((select team from t_ub), null, 'dismiss');
do $$ begin
  if exists (select 1 from jsonb_array_elements(public.admin_reports()) e where (e->>'team_id')::bigint = (select team from t_ub)) then
    raise exception 'check failed: dismissed block report still open';
  end if;
end $$;
reset role;

select 'ALL USER BLOCK TESTS PASSED' as result;
