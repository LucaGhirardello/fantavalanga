-- Social kits on time (Luca, 25/12/2026: they post on Instagram by themselves).
-- GitHub's own schedule started the workflow "Social kit" hours late (25/12: the 21:53 run
-- at 01:53), so Supabase's scheduler starts it too, as it does for the FIS import
-- (20261113150000_live_sync.sql, same token in Vault). Two starts are harmless: each kit is
-- made once and posted once.

/** Starts the workflow "Social kit" on GitHub. Returns what it did (for the logs). */
create or replace function public.dispatch_social_kit()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text;
begin
  select decrypted_secret into v_token from vault.decrypted_secrets where name = 'github_dispatch_token';
  if v_token is null then
    return 'no token';
  end if;
  perform net.http_post(
    url := 'https://api.github.com/repos/LucaGhirardello/fantavalanga/actions/workflows/social-kit.yml/dispatches',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_token,
      'Accept', 'application/vnd.github+json',
      'X-GitHub-Api-Version', '2022-11-28',
      'User-Agent', 'skigame-scheduler'
    ),
    body := jsonb_build_object('ref', 'main')
  );
  return 'started';
end;
$$;

-- Server-only: nobody calls this from the app.
revoke execute on function public.dispatch_social_kit() from public, anon, authenticated;

-- pg_cron counts in UTC; in winter Italy is one hour ahead: 07:23, 14:53 and 21:10
-- (a 09:00 lock opens its preview at 21:00, 36 hours before).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron')
     and exists (select 1 from pg_extension where extname = 'pg_net') then
    perform cron.schedule('social-kit-morning', '23 6 * * *', 'select public.dispatch_social_kit()');
    perform cron.schedule('social-kit-afternoon', '53 13 * * *', 'select public.dispatch_social_kit()');
    perform cron.schedule('social-kit-evening', '10 20 * * *', 'select public.dispatch_social_kit()');
  end if;
end $$;
