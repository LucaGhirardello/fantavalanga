-- When the scheduler starts the FIS import (SPEC 5b, C2). Times in Italian time.
reset role;
update public.races set start_time = null, run2_time = null;
update public.races set start_time = '2026-11-14 10:00+01', run2_time = '2026-11-14 13:00+01', status = 'scheduled'
where id = (select min(id) from public.races);

do $$
declare
  due text;
begin
  -- Nothing on a quiet afternoon outside the hourly tick.
  due := public.fis_sync_due('2026-11-14 08:30+01');
  if due is not null then raise exception 'check failed: 08:30 before the race should be nothing, got %', due; end if;
  -- Hourly tick (minutes 5-9), also during races.
  due := public.fis_sync_due('2026-11-14 08:07+01');
  if due is distinct from 'hourly' then raise exception 'check failed: 08:07 should be hourly, got %', due; end if;
  due := public.fis_sync_due('2026-11-14 11:06+01');
  if due is distinct from 'hourly' then raise exception 'check failed: 11:06 should be hourly, got %', due; end if;
  -- At night only at 3.
  due := public.fis_sync_due('2026-11-14 02:07+01');
  if due is not null then raise exception 'check failed: 02:07 should be nothing, got %', due; end if;
  due := public.fis_sync_due('2026-11-14 03:07+01');
  if due is distinct from 'hourly' then raise exception 'check failed: 03:07 should be hourly, got %', due; end if;
  -- Live from 15 minutes before the start to 2h30 after the second run.
  due := public.fis_sync_due('2026-11-14 09:44+01');
  if due is not null then raise exception 'check failed: 09:44 should be nothing, got %', due; end if;
  due := public.fis_sync_due('2026-11-14 09:50+01');
  if due is distinct from 'live' then raise exception 'check failed: 09:50 should be live, got %', due; end if;
  due := public.fis_sync_due('2026-11-14 15:20+01');
  if due is distinct from 'live' then raise exception 'check failed: 15:20 should be live, got %', due; end if;
  due := public.fis_sync_due('2026-11-14 15:35+01');
  if due is not null then raise exception 'check failed: 15:35 should be nothing, got %', due; end if;
  -- Live every 10 minutes (21/11): the tick at :55 is skipped.
  due := public.fis_sync_due('2026-11-14 10:55+01');
  if due is not null then raise exception 'check failed: 10:55 should be nothing, got %', due; end if;
  due := public.fis_sync_due('2026-11-14 11:00+01');
  if due is distinct from 'live' then raise exception 'check failed: 11:00 should be live, got %', due; end if;
  -- A quiet day (no races today or tomorrow, no lock soon): every 3 hours.
  due := public.fis_sync_due('2026-08-10 08:07+02');
  if due is not null then raise exception 'check failed: quiet 08:07 should be nothing, got %', due; end if;
  due := public.fis_sync_due('2026-08-10 10:07+02');
  if due is distinct from 'hourly' then raise exception 'check failed: quiet 10:07 should be hourly, got %', due; end if;
  due := public.fis_sync_due('2026-08-10 03:07+02');
  if due is distinct from 'hourly' then raise exception 'check failed: quiet 03:07 should be hourly, got %', due; end if;
end $$;

-- Cancelled races do not count.
update public.races set status = 'cancelled' where id = (select min(id) from public.races);
do $$
begin
  if public.fis_sync_due('2026-11-14 10:30+01') is not null then raise exception 'check failed: cancelled race is live'; end if;
end $$;

-- The app cannot call them.
set local role authenticated;
do $$
begin
  perform public.fis_sync_due();
  raise exception 'check failed: the app can call fis_sync_due';
exception when insufficient_privilege then null;
end $$;
reset role;

select 'ALL LIVE SYNC TESTS PASSED' as result;
