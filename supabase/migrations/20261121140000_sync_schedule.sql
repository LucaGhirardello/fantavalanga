-- Fewer GitHub Actions minutes (free plan: 2,000 a month on a private repository).
-- In November the FIS import took about 430 minutes in three weeks; in December, with
-- races almost every day, the old schedule would have gone over the limit.
--   * while a race is on: every 10 minutes (was 5);
--   * hourly only on busy days (races today or tomorrow, or a lineup lock within 36
--     hours); on quiet days every 3 hours (7, 10, 13, 16, 19, 22); at night only at 3.
create or replace function public.fis_sync_due(p_now timestamptz default now())
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_local timestamp := p_now at time zone 'Europe/Rome';
  v_today date := v_local::date;
  v_hour int := extract(hour from v_local);
  v_minute int := extract(minute from v_local);
  v_busy boolean;
  v_live boolean;
begin
  if v_minute between 5 and 9 then
    if v_hour = 3 then
      return 'hourly';
    end if;
    if v_hour not between 1 and 5 then
      select exists (
        select 1 from public.races r
        where r.status <> 'cancelled' and r.race_date between v_today and v_today + 1
      ) or exists (
        select 1 from public.rounds o
        where o.lock_at between p_now and p_now + interval '36 hours'
      ) into v_busy;
      if v_busy or v_hour % 3 = 1 then
        return 'hourly';
      end if;
    end if;
  end if;
  -- From 15 minutes before the start to 2h30 after the start of the last run, every
  -- 10 minutes (the scheduler ticks every 5: only the ticks at :00, :10, :20…).
  if v_minute % 10 >= 5 then
    return null;
  end if;
  select exists (
    select 1 from public.races r
    where r.status <> 'cancelled'
      and r.start_time is not null
      and p_now >= r.start_time - interval '15 minutes'
      and p_now <= coalesce(r.run2_time, r.start_time) + interval '2 hours 30 minutes'
  ) into v_live;
  return case when v_live then 'live' end;
end;
$$;

revoke execute on function public.fis_sync_due(timestamptz) from public, anon, authenticated;
