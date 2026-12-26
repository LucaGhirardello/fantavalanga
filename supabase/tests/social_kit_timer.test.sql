-- The timer of the social kits: the app cannot start it.
set local role authenticated;
do $$
begin
  perform public.dispatch_social_kit();
  raise exception 'check failed: the app can call dispatch_social_kit';
exception when insufficient_privilege then null;
end $$;
reset role;

select 'ALL SOCIAL KIT TIMER TESTS PASSED' as result;
