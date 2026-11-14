-- Start lists and race-day columns (SPEC 5b, B7 and C1): public to read, admins write.
reset role;

-- A race without a start list yet (real ones may already have theirs).
create temp table t_race_day as
select min(r.id) as race_id from public.races r
where not exists (select 1 from public.race_start_list s where s.race_id = r.id);
grant select on t_race_day to anon, authenticated;

insert into public.race_start_list (race_id, athlete_id, bib)
select (select race_id from t_race_day), a.id, row_number() over (order by a.id)
from public.athletes a where a.gender = 'F' limit 3;

set local role anon;
do $$
begin
  if (select count(*) from public.race_start_list where race_id = (select race_id from t_race_day)) <> 3 then
    raise exception 'check failed: start list readable without signing in';
  end if;
  perform 1 from public.races where run2_time is null and watch_url is null and watch_channel is null limit 1;
end $$;

-- A signed-in user who is not an admin cannot write (RLS).
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000e1", "role": "authenticated"}';
do $$
declare n int;
begin
  update public.race_start_list set bib = 99;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'check failed: a normal user changed the start list'; end if;
  update public.races set watch_url = 'https://example.test/live';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'check failed: a normal user changed a race'; end if;
end $$;

reset role;
do $$
begin
  begin
    update public.races set watch_url = 'javascript:alert(1)' where id = (select min(id) from public.races);
    raise exception 'check failed: a link that is not https was accepted';
  exception when check_violation then null;
  end;
end $$;

select 'ALL RACE DAY TESTS PASSED' as result;
