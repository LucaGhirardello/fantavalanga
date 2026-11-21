-- Phone app devices (Expo push tokens) next to browsers (L4, 21/11/2026).
reset role;
insert into auth.users (id, email, aud, role)
values ('00000000-0000-4000-8000-0000000000a7', 'expo-push@example.test', 'authenticated', 'authenticated');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000a7", "role": "authenticated"}';
insert into public.push_subscriptions (expo_token) values ('ExponentPushToken[abcdefghij1234]');
do $$
begin
  -- A token that is not an Expo token is refused.
  begin
    insert into public.push_subscriptions (expo_token) values ('not-a-token');
    raise exception 'bad token accepted';
  exception when check_violation then null;
  end;
  -- A row cannot be half browser and half phone.
  begin
    insert into public.push_subscriptions (expo_token, endpoint, p256dh, auth)
    values ('ExponentPushToken[zzzzzzzzzz9999]', 'https://push.example/1', 'k', 'a');
    raise exception 'mixed row accepted';
  exception when check_violation then null;
  end;
  if (select count(*) from public.push_subscriptions where user_id = '00000000-0000-4000-8000-0000000000a7') <> 1 then
    raise exception 'phone device not saved';
  end if;
end $$;
reset role;

select 'ALL EXPO PUSH TESTS PASSED' as result;
