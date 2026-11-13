-- SPEC 5b, C2: points almost live. Supabase's own scheduler (pg_cron) starts the
-- FIS import on GitHub (workflow "FIS sync") at the right moments:
--   * every 5 minutes while a race is on ("live": only today's races);
--   * once an hour otherwise (every 3 hours at night), since GitHub's own hourly
--     schedule in practice runs only every 6-8 hours.
-- The GitHub token (fine-grained, this repository only, "Actions: read and write")
-- is kept in Supabase Vault as "github_dispatch_token"; the workflow "Live setup"
-- copies it there from the repository secret. Without it nothing is sent.

/** Which import is due at a given moment: 'live', 'hourly' or null (nothing). */
create or replace function public.fis_sync_due(p_now timestamptz default now())
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_local timestamp := p_now at time zone 'Europe/Rome';
  v_hour int := extract(hour from v_local);
  v_minute int := extract(minute from v_local);
  v_live boolean;
begin
  -- One tick an hour (minutes 5-9) runs the full import, which also reads today's races;
  -- at night (1-5) only at 3.
  if v_minute between 5 and 9 and (v_hour not between 1 and 5 or v_hour = 3) then
    return 'hourly';
  end if;
  -- From 15 minutes before the start to 2h30 after the start of the last run.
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

/** Starts the FIS import on GitHub when one is due. Returns what it did (for the logs). */
create or replace function public.dispatch_fis_sync()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text := public.fis_sync_due(now());
  v_token text;
begin
  if v_kind is null then
    return 'nothing due';
  end if;
  select decrypted_secret into v_token from vault.decrypted_secrets where name = 'github_dispatch_token';
  if v_token is null then
    return 'no token';
  end if;
  perform net.http_post(
    url := 'https://api.github.com/repos/LucaGhirardello/fantavalanga/actions/workflows/sync-fis.yml/dispatches',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_token,
      'Accept', 'application/vnd.github+json',
      'X-GitHub-Api-Version', '2022-11-28',
      'User-Agent', 'skigame-scheduler'
    ),
    body := jsonb_build_object('ref', 'main', 'inputs', jsonb_build_object('live', (v_kind = 'live')::text))
  );
  return v_kind;
end;
$$;

-- Server-only: nobody calls these from the app.
revoke execute on function public.fis_sync_due(timestamptz) from public, anon, authenticated;
revoke execute on function public.dispatch_fis_sync() from public, anon, authenticated;

-- The scheduler itself. Only on Supabase (the local test database has no pg_cron).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron')
     and exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net with schema extensions;
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('fis-sync', '*/5 * * * *', 'select public.dispatch_fis_sync()');
  end if;
end $$;
