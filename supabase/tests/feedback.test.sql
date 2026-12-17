-- Feedback (17/12/2026): players send, only the admin reads.
-- Run with: npm run db:test  (inside a transaction that is rolled back).

reset role;

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-4000-8000-0000000018b1', 'feedback-a@example.test', 'authenticated', 'authenticated');

create or replace function pg_temp.fb_check(p_ok boolean, p_what text) returns void language plpgsql as $$
begin
  if not coalesce(p_ok, false) then
    raise exception 'check failed: %', p_what;
  end if;
end;
$$;

create or replace function pg_temp.fb_error(p_sql text, p_code text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'expected error % but the call succeeded: %', p_code, p_sql;
exception when others then
  if sqlerrm <> p_code then
    raise exception 'expected error %, got %', p_code, sqlerrm;
  end if;
end;
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000018b1", "role": "authenticated"}';

select public.send_feedback('  Bellissimo gioco, ma vorrei più statistiche!  ', 'de', 'web');
select pg_temp.fb_error($$select public.send_feedback('ok', 'it', 'web')$$, 'feedback too short');
select pg_temp.fb_error($$select public.send_feedback(repeat('a', 2001), 'it', 'web')$$, 'feedback too long');
select pg_temp.fb_error($$select public.admin_feedback()$$, 'admin only');
-- A player cannot read any feedback, not even their own, nor write straight into the table.
select pg_temp.fb_check((select count(*) from public.feedback) = 0, 'player reads no feedback');
select pg_temp.fb_error($$insert into public.feedback (user_id, message) values ('00000000-0000-4000-8000-0000000018b1', 'ciao ciao')$$, 'permission denied for table feedback');

-- At most 10 a day.
select public.send_feedback('messaggio ' || n, 'it', 'android') from generate_series(2, 10) n;
select pg_temp.fb_error($$select public.send_feedback('un altro ancora', 'it', 'web')$$, 'too many feedback messages');

reset role;
select pg_temp.fb_check(
  (select count(*) from public.feedback where user_id = '00000000-0000-4000-8000-0000000018b1') = 10,
  'ten messages saved'
);
select pg_temp.fb_check(
  exists (select 1 from public.feedback where message = 'Bellissimo gioco, ma vorrei più statistiche!' and language = 'de' and platform = 'web'),
  'message trimmed, language and platform saved'
);

-- Not signed in: no feedback.
set local role anon;
select pg_temp.fb_error($$select public.send_feedback('ciao a tutti', 'it', 'web')$$, 'permission denied for function send_feedback');
reset role;
