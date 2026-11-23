-- A notification to the team when the admin gives it extra snowflakes (Luca, 23/11/2026).
-- The admin function writes a notice; the push sender (scripts/push.ts, run by the FIS
-- import) sends it once, and the import is started at once so it arrives in a couple of
-- minutes (at night, 23-8, it waits for the morning like the other notifications).

create table public.team_notices (
  id bigint generated always as identity primary key,
  team_id bigint not null references public.teams (id) on delete cascade,
  kind text not null check (kind in ('extra_budget')),
  amount integer not null,
  total integer not null,
  created_at timestamptz not null default now()
);
create index team_notices_created_idx on public.team_notices (created_at);
create index team_notices_team_idx on public.team_notices (team_id);

-- Server-only, like push_log.
alter table public.team_notices enable row level security;
grant all on public.team_notices to service_role;

alter table public.push_log drop constraint push_log_kind_check;
alter table public.push_log add constraint push_log_kind_check check (kind in ('lock', 'results', 'start', 'notice'));

-- Starts the FIS import (live mode: quick) so the notifications go out now. Never fails:
-- without the token or pg_net (e.g. the local test database) the next import sends them.
create function public.dispatch_push_now()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text;
begin
  select decrypted_secret into v_token from vault.decrypted_secrets where name = 'github_dispatch_token';
  if v_token is null then
    return;
  end if;
  perform net.http_post(
    url := 'https://api.github.com/repos/LucaGhirardello/fantavalanga/actions/workflows/sync-fis.yml/dispatches',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_token,
      'Accept', 'application/vnd.github+json',
      'X-GitHub-Api-Version', '2022-11-28',
      'User-Agent', 'skigame-admin'
    ),
    body := jsonb_build_object('ref', 'main', 'inputs', jsonb_build_object('live', 'true'))
  );
exception when others then
  null;
end;
$$;
revoke execute on function public.dispatch_push_now() from public, anon, authenticated;

-- As before, plus the notice when the extra snowflakes go up.
create or replace function public.admin_set_extra_budget(p_team_id bigint, p_extra integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old smallint;
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'not_allowed';
  end if;
  if p_extra not between 0 and 100 then
    raise exception 'invalid_extra';
  end if;
  select extra_budget into v_old from public.teams where id = p_team_id for update;
  if not found then
    raise exception 'no_team';
  end if;
  update public.teams set extra_budget = p_extra where id = p_team_id;
  if p_extra > v_old then
    insert into public.team_notices (team_id, kind, amount, total)
    values (p_team_id, 'extra_budget', p_extra - v_old, 100 + p_extra);
    perform public.dispatch_push_now();
  end if;
end;
$$;
