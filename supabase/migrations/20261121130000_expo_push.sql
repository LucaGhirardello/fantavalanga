-- L4 (lancio di dicembre): notifications on the phone apps through Expo's push service
-- (free, no per-user limit), next to the web push of the browsers (F1).
-- A device row is either a browser (endpoint + keys) or a phone app (Expo push token).

alter table public.push_subscriptions
  alter column endpoint drop not null,
  alter column p256dh drop not null,
  alter column auth drop not null,
  add column expo_token text unique check (expo_token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,200}\]$'),
  add constraint push_subscriptions_one_kind check (
    (expo_token is null and endpoint is not null and p256dh is not null and auth is not null)
    or (expo_token is not null and endpoint is null and p256dh is null and auth is null)
  );

-- The sender reads devices and logs page by page; these keep it fast with many users.
create index if not exists push_log_user_kind_idx on public.push_log (user_id, kind, sent_at);
