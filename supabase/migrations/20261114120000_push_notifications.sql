-- SPEC 5b, F1: web push notifications.
--   * push_subscriptions: one row per browser/phone that allowed notifications;
--   * push_prefs: what each user wants (lock reminder, results, "about to start");
--   * push_log: what was sent, so nothing goes out twice and the daily limit holds.
-- The keys that sign the notifications (VAPID) are kept in Supabase Vault
-- ("vapid_public_key", "vapid_private_key"), created by the "Push setup" workflow.

create table public.push_subscriptions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  endpoint text not null unique check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_id_idx on public.push_subscriptions (user_id);

create table public.push_prefs (
  user_id uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  lock boolean not null default true,
  results boolean not null default true,
  -- "Tra circa 5 minuti scende X": off by default (SPEC 5b, C1).
  start boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.push_log (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('lock', 'results', 'start')),
  ref text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, kind, ref)
);
create index push_log_sent_at_idx on public.push_log (sent_at);

alter table public.push_subscriptions enable row level security;
alter table public.push_prefs enable row level security;
alter table public.push_log enable row level security;

-- Users see and manage only their own devices and preferences; the log is server-only.
create policy "Users manage their own push subscriptions"
  on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Users manage their own push preferences"
  on public.push_prefs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, delete on public.push_subscriptions to authenticated;
grant select, insert, update on public.push_prefs to authenticated;
grant all on public.push_subscriptions, public.push_prefs, public.push_log to service_role;

/** The public key the app needs to subscribe (public by nature). */
create or replace function public.push_public_key()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'vapid_public_key';
$$;

/** Both keys, for the server that sends the notifications (secret key only). */
create or replace function public.push_keys()
returns table (public_key text, private_key text)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select decrypted_secret from vault.decrypted_secrets where name = 'vapid_public_key'),
    (select decrypted_secret from vault.decrypted_secrets where name = 'vapid_private_key');
$$;

revoke execute on function public.push_public_key() from public;
grant execute on function public.push_public_key() to anon, authenticated;
revoke execute on function public.push_keys() from public, anon, authenticated;
grant execute on function public.push_keys() to service_role;
