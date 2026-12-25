-- Blocking a player also tells the developer (25/12/2026). App Review's checklist for
-- guideline 1.2 says: "Blocking should also notify the developer of the inappropriate
-- content and should remove it from the user's feed instantly". The second half is
-- already there (20261224190000_user_blocks); this adds the first, on the server only,
-- so the apps need no new build (they already call block_team()):
--   * a new block files an open report with reason 'block' on the blocked team, which
--     the admin sees and handles in Admin → Segnalazioni like the other reports. Once
--     per block and within the same 20-a-day limit as the other reports; the block
--     itself always happens. Unblocking leaves the report to the admin;
--   * admin_reports() also says whether the team was blocked (block_reported);
--   * moderation_alert(): for the push sender only (scripts/push.ts, service role), the
--     admins and the newest open report, so each new report or block reaches the admin's
--     devices within minutes (never at night, like the other notifications).
-- Players still report only names and photos (report_content() keeps its own check).

alter table public.content_reports drop constraint content_reports_reason_check;
alter table public.content_reports
  add constraint content_reports_reason_check check (reason in ('name', 'photo', 'block'));

-- As before, plus the report to the developer when the block is new.
create or replace function public.block_team(p_team_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_owner uuid;
  v_new integer;
begin
  if v_user is null then
    raise exception 'not signed in';
  end if;
  select t.user_id into v_owner from public.teams t where t.id = p_team_id;
  if v_owner is null then
    raise exception 'team not found';
  end if;
  if v_owner = v_user then
    raise exception 'cannot block yourself';
  end if;
  if (select count(*) from public.user_blocks b where b.blocker = v_user) >= 500 then
    raise exception 'too many blocks';
  end if;
  insert into public.user_blocks (blocker, blocked) values (v_user, v_owner)
  on conflict do nothing;
  get diagnostics v_new = row_count;
  if v_new > 0
     and (select count(*) from public.content_reports r
          where r.reporter = v_user and r.created_at > now() - interval '1 day') < 20
     and not exists (
       select 1 from public.content_reports r
       where r.reporter = v_user and r.team_id = p_team_id and r.reason = 'block' and r.resolved_at is null
     ) then
    insert into public.content_reports (reporter, team_id, reason) values (v_user, p_team_id, 'block');
  end if;
end;
$$;

-- As before, plus block_reported.
create or replace function public.admin_reports()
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
        bool_or(r.reason = 'block') as block_reported,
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

-- Push sender only: who to alert (the admins) and the newest open report; no rows when
-- nothing is open.
create function public.moderation_alert()
returns table (user_id uuid, latest_report bigint, open_reports integer)
language sql
stable
security definer
set search_path = ''
as $$
  select p.user_id, o.latest, o.open
  from public.profiles p
  cross join (
    select max(c.id) as latest, count(*)::integer as open
    from public.content_reports c
    where c.resolved_at is null
  ) o
  where p.role = 'admin' and o.open > 0;
$$;

revoke execute on function public.moderation_alert() from public, anon, authenticated;
grant execute on function public.moderation_alert() to service_role;
