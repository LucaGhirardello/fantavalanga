-- The two automatic emails to new players (Luca, 27/12/2026), 24 hours after signing up:
--   * 'team':   no team yet, or a team without athletes: "Il cancelletto ti aspetta";
--   * 'league': a team with athletes but in no league: "Da solo in seggiovia?".
-- Each one at most once per account, never both at once, never after "Non voglio più
-- ricevere queste mail". Sent by scripts/player-mails.ts, after each FIS import.

-- What went out (or is going out): written before sending, so nothing goes out twice.
create table public.player_mails (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('team', 'league')),
  sent_at timestamptz not null default now(),
  primary key (user_id, kind)
);
create index player_mails_sent_at_idx on public.player_mails (sent_at);

-- The secret code in each player's "no more emails" link, and whether it was used.
create table public.player_mail_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  opted_out_at timestamptz
);

-- Server only: no policy for anyone, no grant to the app's roles.
alter table public.player_mails enable row level security;
alter table public.player_mail_settings enable row level security;
grant all on public.player_mails, public.player_mail_settings to service_role;

/** Who should get which email now (oldest accounts first). Server only: it returns addresses. */
create function public.due_player_mails(p_season text)
returns table (user_id uuid, email text, kind text)
language sql
stable
security definer
set search_path = ''
as $$
  with players as (
    select u.id, u.email::text as email, u.confirmed_at,
      (select max(t.created_at) from public.teams t
        where t.user_id = u.id and t.season = p_season
          and exists (select 1 from public.team_members m where m.team_id = t.id)) as team_since,
      exists (select 1 from public.teams t join public.league_members l on l.team_id = t.id
        where t.user_id = u.id and t.season = p_season) as in_league
    from auth.users u
    where u.confirmed_at <= now() - interval '24 hours'
      and coalesce(u.email, '') <> ''
      and not exists (select 1 from public.profiles p where p.user_id = u.id and p.role = 'admin')
      and not exists (select 1 from public.player_mail_settings s where s.user_id = u.id and s.opted_out_at is not null)
      -- Never two emails within a day.
      and not exists (select 1 from public.player_mails m where m.user_id = u.id and m.sent_at > now() - interval '24 hours')
  ), wanted as (
    select p.id, p.email, p.confirmed_at,
      case
        when p.team_since is null then 'team'
        when not p.in_league and p.team_since <= now() - interval '24 hours' then 'league'
      end as kind
    from players p
  )
  select w.id, w.email, w.kind
  from wanted w
  where w.kind is not null
    and not exists (select 1 from public.player_mails m where m.user_id = w.id and m.kind = w.kind)
  order by w.confirmed_at, w.id;
$$;

/** Marks one email as sent and returns the player's "no more emails" code; null = do not send. */
create function public.claim_player_mail(p_user uuid, p_kind text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token uuid;
begin
  insert into public.player_mail_settings (user_id) values (p_user) on conflict (user_id) do nothing;
  select s.token into v_token from public.player_mail_settings s where s.user_id = p_user and s.opted_out_at is null;
  if v_token is null then
    return null;
  end if;
  insert into public.player_mails (user_id, kind) values (p_user, p_kind) on conflict (user_id, kind) do nothing;
  if not found then
    return null;
  end if;
  return v_token;
end;
$$;

/** The link at the bottom of the emails: works without signing in. True when the code exists. */
create function public.stop_player_mails(p_token uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.player_mail_settings s set opted_out_at = coalesce(s.opted_out_at, now()) where s.token = p_token;
  return found;
end;
$$;

revoke execute on function public.due_player_mails(text) from public, anon, authenticated;
revoke execute on function public.claim_player_mail(uuid, text) from public, anon, authenticated;
revoke execute on function public.stop_player_mails(uuid) from public;
grant execute on function public.due_player_mails(text) to service_role;
grant execute on function public.claim_player_mail(uuid, text) to service_role;
grant execute on function public.stop_player_mails(uuid) to anon, authenticated;
