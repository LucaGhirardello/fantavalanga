-- Reports of offensive names and photos (Luca, 20/12/2026), as Apple asks of apps where
-- players see what other players write (App Store guideline 1.2):
--   * a signed-in player reports the name or the photo of a team (team card) or of a
--     league they belong to, through report_content(), at most 20 a day;
--   * players never read reports; the admin reads the open ones with admin_reports()
--     and acts with admin_moderate(): remove the photo, reset the name to a neutral one
--     ("Squadra 123" / "Lega 45") or dismiss. Every open report of that team or league
--     is then closed.

create table public.content_reports (
  id bigint generated always as identity primary key,
  reporter uuid not null references auth.users (id) on delete cascade,
  team_id bigint references public.teams (id) on delete cascade,
  league_id bigint references public.leagues (id) on delete cascade,
  reason text not null check (reason in ('name', 'photo')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolution text check (resolution in ('remove_photo', 'reset_name', 'dismiss')),
  check ((team_id is null) <> (league_id is null))
);

create index content_reports_reporter_created on public.content_reports (reporter, created_at);
create index content_reports_team on public.content_reports (team_id) where team_id is not null;
create index content_reports_league on public.content_reports (league_id) where league_id is not null;

comment on table public.content_reports is 'Reports of team/league names and photos. Written only by report_content(), read and closed by the admin.';

alter table public.content_reports enable row level security;

-- Only the admin, straight on the table; players go through report_content().
grant select, delete on public.content_reports to authenticated;

create policy content_reports_admin_select on public.content_reports
  for select to authenticated
  using ((select public.is_admin()));

create policy content_reports_admin_delete on public.content_reports
  for delete to authenticated
  using ((select public.is_admin()));

create function public.report_content(p_team_id bigint, p_league_id bigint, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'not signed in';
  end if;
  if (p_team_id is null) = (p_league_id is null) then
    raise exception 'report one team or one league';
  end if;
  if p_reason is null or p_reason not in ('name', 'photo') then
    raise exception 'unknown reason';
  end if;
  if p_team_id is not null and not exists (select 1 from public.teams t where t.id = p_team_id) then
    raise exception 'team not found';
  end if;
  -- A league is private: only its members see it, so only they can report it.
  if p_league_id is not null and not exists (
    select 1 from public.league_members m join public.teams t on t.id = m.team_id
    where m.league_id = p_league_id and t.user_id = v_user
  ) then
    raise exception 'league not found';
  end if;
  if (select count(*) from public.content_reports r where r.reporter = v_user and r.created_at > now() - interval '1 day') >= 20 then
    raise exception 'too many reports';
  end if;
  -- The same open report twice counts once.
  if exists (
    select 1 from public.content_reports r
    where r.reporter = v_user and r.reason = p_reason and r.resolved_at is null
      and r.team_id is not distinct from p_team_id and r.league_id is not distinct from p_league_id
  ) then
    return;
  end if;
  insert into public.content_reports (reporter, team_id, league_id, reason)
  values (v_user, p_team_id, p_league_id, p_reason);
end;
$$;

revoke execute on function public.report_content(bigint, bigint, text) from public, anon;
grant execute on function public.report_content(bigint, bigint, text) to authenticated;

-- Admin only: the open reports grouped by team or league, oldest first, with what is
-- reported now (name and photo) and how many players reported it.
create function public.admin_reports()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admin only';
  end if;
  return coalesce((
    select jsonb_agg(row_to_json(x) order by x.first_at)
    from (
      select
        r.team_id, r.league_id,
        coalesce(t.name, l.name) as name,
        coalesce(t.foto_url, l.foto_url) as foto_url,
        bool_or(r.reason = 'name') as name_reported,
        bool_or(r.reason = 'photo') as photo_reported,
        count(distinct r.reporter) as reporters,
        min(r.created_at) as first_at
      from public.content_reports r
      left join public.teams t on t.id = r.team_id
      left join public.leagues l on l.id = r.league_id
      where r.resolved_at is null
      group by r.team_id, r.league_id, t.name, l.name, t.foto_url, l.foto_url
    ) x
  ), '[]'::jsonb);
end;
$$;

revoke execute on function public.admin_reports() from public, anon;
grant execute on function public.admin_reports() to authenticated;

-- Admin only: acts on a reported team or league and closes all its open reports.
-- The photo file stays in storage (the owner's folder); the app stops showing it.
create function public.admin_moderate(p_team_id bigint, p_league_id bigint, p_action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admin only';
  end if;
  if (p_team_id is null) = (p_league_id is null) then
    raise exception 'one team or one league';
  end if;
  if p_action is null or p_action not in ('remove_photo', 'reset_name', 'dismiss') then
    raise exception 'unknown action';
  end if;
  if p_action = 'remove_photo' then
    update public.teams set foto_url = null where id = p_team_id;
    update public.leagues set foto_url = null where id = p_league_id;
  elsif p_action = 'reset_name' then
    update public.teams set name = 'Squadra ' || id where id = p_team_id;
    update public.leagues set name = 'Lega ' || id where id = p_league_id;
  end if;
  update public.content_reports
  set resolved_at = now(), resolution = p_action
  where resolved_at is null
    and team_id is not distinct from p_team_id and league_id is not distinct from p_league_id;
end;
$$;

revoke execute on function public.admin_moderate(bigint, bigint, text) from public, anon;
grant execute on function public.admin_moderate(bigint, bigint, text) to authenticated;
