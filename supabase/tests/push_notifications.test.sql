-- Push notifications (SPEC 5b, F1): own devices and preferences only; keys server-only.
reset role;
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-4000-8000-0000000000f1', 'f1@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000000f2', 'f2@example.test', 'authenticated', 'authenticated');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000f1", "role": "authenticated"}';
do $$
begin
  insert into public.push_subscriptions (endpoint, p256dh, auth) values ('https://push.example.test/f1', 'key', 'auth');
  insert into public.push_prefs (start) values (true);
  if (select count(*) from public.push_subscriptions) <> 1 then raise exception 'check failed: own subscription'; end if;
  if not (select start and lock and results from public.push_prefs) then raise exception 'check failed: preferences and defaults'; end if;
  begin
    insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
    values ('00000000-0000-4000-8000-0000000000f2', 'https://push.example.test/x', 'k', 'a');
    raise exception 'check failed: subscribed someone else';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.push_log;
    raise exception 'check failed: the log is readable';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.push_keys();
    raise exception 'check failed: the private key is readable by users';
  exception when insufficient_privilege then null;
  end;
  perform public.push_public_key();
end $$;

set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000f2", "role": "authenticated"}';
do $$
begin
  if exists (select 1 from public.push_subscriptions) or exists (select 1 from public.push_prefs) then
    raise exception 'check failed: another user sees my devices or preferences';
  end if;
end $$;

set local role anon;
do $$
begin
  perform public.push_public_key();
  begin
    perform 1 from public.push_subscriptions;
    raise exception 'check failed: visitors read subscriptions';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

select 'ALL PUSH NOTIFICATION TESTS PASSED' as result;
