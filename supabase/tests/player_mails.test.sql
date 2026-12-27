-- The two automatic emails to new players (27/12/2026): who gets which, once, and the stop link.
-- Run with: npm run db:test  (inside a transaction that is rolled back).

reset role;

create or replace function pg_temp.pm_check(p_ok boolean, p_what text) returns void language plpgsql as $$
begin
  if not coalesce(p_ok, false) then
    raise exception 'check failed: %', p_what;
  end if;
end;
$$;
create or replace function pg_temp.pm_kind(p_n text) returns text language sql as $$
  select d.kind from public.due_player_mails('2099/00') d where d.user_id = ('00000000-0000-4000-8000-0000000027' || p_n)::uuid;
$$;

-- a1: no team; a2: signed up an hour ago; a3: never confirmed; a4: team without athletes;
-- a5: team, no league; a6: team in a league; a7: the team was made an hour ago; a8: admin.
insert into auth.users (id, email, aud, role, email_confirmed_at)
select ('00000000-0000-4000-8000-0000000027' || n)::uuid, 'mail-' || n || '@example.test', 'authenticated', 'authenticated',
  case n when 'a2' then now() - interval '1 hour' when 'a3' then null else now() - interval '3 days' end
from unnest(array['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8']) n;
update public.profiles set role = 'admin' where user_id = '00000000-0000-4000-8000-0000000027a8';

insert into public.rounds (season, number, start_date, end_date) values ('2099/00', 1, '2099-10-24', '2099-10-25');
insert into public.teams (user_id, name, season, created_at)
select ('00000000-0000-4000-8000-0000000027' || n)::uuid, 'Mail prova ' || n, '2099/00',
  case n when 'a7' then now() - interval '1 hour' else now() - interval '2 days' end
from unnest(array['a4', 'a5', 'a6', 'a7']) n;
insert into public.team_members (team_id, athlete_id, purchase_price, from_round)
select t.id, (select min(id) from public.athletes), 5, (select id from public.rounds where season = '2099/00')
from public.teams t where t.season = '2099/00' and t.name <> 'Mail prova a4';
insert into public.leagues (name, invite_code, owner_team_id, start_round_id)
select 'Mail prova', 'MAILPR', t.id, (select id from public.rounds where season = '2099/00') from public.teams t where t.name = 'Mail prova a6' and t.season = '2099/00';
insert into public.league_members (league_id, team_id)
select l.id, l.owner_team_id from public.leagues l where l.invite_code = 'MAILPR' on conflict do nothing;

select pg_temp.pm_check(pg_temp.pm_kind('a1') = 'team', 'no team: team email');
select pg_temp.pm_check(pg_temp.pm_kind('a2') is null, 'less than 24 hours: nothing');
select pg_temp.pm_check(pg_temp.pm_kind('a3') is null, 'not confirmed: nothing');
select pg_temp.pm_check(pg_temp.pm_kind('a4') = 'team', 'team without athletes: team email');
select pg_temp.pm_check(pg_temp.pm_kind('a5') = 'league', 'no league: league email');
select pg_temp.pm_check(pg_temp.pm_kind('a6') is null, 'in a league: nothing');
select pg_temp.pm_check(pg_temp.pm_kind('a7') is null, 'team made an hour ago: nothing yet');
select pg_temp.pm_check(pg_temp.pm_kind('a8') is null, 'admin: nothing');

-- Once only.
select pg_temp.pm_check(public.claim_player_mail('00000000-0000-4000-8000-0000000027a5', 'league') is not null, 'first claim');
select pg_temp.pm_check(public.claim_player_mail('00000000-0000-4000-8000-0000000027a5', 'league') is null, 'second claim refused');
select pg_temp.pm_check(pg_temp.pm_kind('a5') is null, 'already sent: nothing');
update public.player_mails set sent_at = now() - interval '9 days' where user_id = '00000000-0000-4000-8000-0000000027a5';
select pg_temp.pm_check(pg_temp.pm_kind('a5') is null, 'already sent days ago: nothing');
-- The team email sent yesterday does not stop the league one later, but not on the same day.
insert into public.player_mails (user_id, kind, sent_at) values ('00000000-0000-4000-8000-0000000027a7', 'team', now() - interval '2 hours');
update public.teams set created_at = now() - interval '2 days' where name = 'Mail prova a7' and season = '2099/00';
select pg_temp.pm_check(pg_temp.pm_kind('a7') is null, 'an email two hours ago: wait');
update public.player_mails set sent_at = now() - interval '2 days' where user_id = '00000000-0000-4000-8000-0000000027a7';
select pg_temp.pm_check(pg_temp.pm_kind('a7') = 'league', 'then the league email');

-- The stop link, without signing in.
select public.claim_player_mail('00000000-0000-4000-8000-0000000027a1', 'team');
delete from public.player_mails where user_id = '00000000-0000-4000-8000-0000000027a1';
select pg_temp.pm_check(pg_temp.pm_kind('a1') = 'team', 'not sent after all: due again');
select set_config('pm.token', (select token::text from public.player_mail_settings where user_id = '00000000-0000-4000-8000-0000000027a1'), true);
set local role anon;
select pg_temp.pm_check(public.stop_player_mails(current_setting('pm.token')::uuid), 'the link stops the emails');
select pg_temp.pm_check(not public.stop_player_mails(gen_random_uuid()), 'an unknown code does nothing');
reset role;
select pg_temp.pm_check(pg_temp.pm_kind('a1') is null, 'stopped: nothing');
select pg_temp.pm_check(public.claim_player_mail('00000000-0000-4000-8000-0000000027a1', 'team') is null, 'stopped: no claim');

-- The app's roles cannot read addresses or codes.
select pg_temp.pm_check(not has_function_privilege('anon', 'public.due_player_mails(text)', 'execute')
  and not has_function_privilege('authenticated', 'public.due_player_mails(text)', 'execute')
  and not has_function_privilege('authenticated', 'public.claim_player_mail(uuid, text)', 'execute'), 'server-only functions');
select pg_temp.pm_check(not has_table_privilege('anon', 'public.player_mail_settings', 'select')
  and not has_table_privilege('authenticated', 'public.player_mail_settings', 'select')
  and not has_table_privilege('authenticated', 'public.player_mails', 'select'), 'server-only tables');

-- All tests share one transaction: this made-up season must not stay the "current" one.
delete from public.leagues where invite_code = 'MAILPR';
delete from public.teams where season = '2099/00';
delete from public.rounds where season = '2099/00';
delete from auth.users where id::text like '00000000-0000-4000-8000-0000000027a%';
