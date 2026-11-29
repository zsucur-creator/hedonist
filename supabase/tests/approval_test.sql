-- Approval gate tests (run after rls_test.sql setup is NOT required).
\set ON_ERROR_STOP 1
insert into auth.users (id, email) values
  ('33333333-3333-3333-3333-333333333333', 'ZSucur@iCloud.com'),   -- owner (case-insensitive)
  ('44444444-4444-4444-4444-444444444444', 'stranger@example.com');

do $$ begin
  assert (select status from public.profiles where id = '33333333-3333-3333-3333-333333333333') = 'approved', 'owner not approved';
  assert (select role from public.profiles where id = '33333333-3333-3333-3333-333333333333') = 'admin', 'owner not admin';
  assert (select status from public.profiles where id = '44444444-4444-4444-4444-444444444444') = 'pending', 'stranger not pending';
end $$;

set role authenticated;

-- Pending user: sees own profile, but cannot read or write any data.
select set_config('request.jwt.claim.sub', '44444444-4444-4444-4444-444444444444', false) \g /dev/null
do $$ begin
  assert (select status from public.profiles) = 'pending', 'pending user cannot see own status';
  begin
    insert into public.recipes (title) values ('Darf nicht');
    raise exception 'pending user could insert';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.profiles set status = 'approved';
    raise exception 'pending user could change own status';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from public.list_access_requests();
    raise exception 'pending user could list requests';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from public.app_config;
    raise exception 'app_config readable';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Owner: writes data, sees and approves the request.
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false) \g /dev/null
insert into public.recipes (title) values ('Rezept vom Owner');
do $$ begin
  assert (select count(*) from public.list_access_requests() where status = 'pending') = 1, 'owner does not see request';
  perform public.set_access_status('44444444-4444-4444-4444-444444444444', 'approved');
  begin
    perform public.set_access_status('33333333-3333-3333-3333-333333333333', 'rejected');
    raise exception 'admin could lock themselves out';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Approved member: can write own data, cannot see owner's data, cannot approve others.
select set_config('request.jwt.claim.sub', '44444444-4444-4444-4444-444444444444', false) \g /dev/null
insert into public.recipes (title) values ('Rezept vom Mitglied');
do $$ begin
  assert (select count(*) from public.recipes) = 1, 'member sees foreign recipes';
  begin
    perform public.set_access_status('33333333-3333-3333-3333-333333333333', 'rejected');
    raise exception 'member could change access';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Rejected again: access is gone immediately.
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false) \g /dev/null
select public.set_access_status('44444444-4444-4444-4444-444444444444', 'rejected') \g /dev/null
select set_config('request.jwt.claim.sub', '44444444-4444-4444-4444-444444444444', false) \g /dev/null
do $$ begin
  assert (select count(*) from public.recipes) = 0, 'rejected user still sees data';
end $$;
reset role;
\echo 'ALL APPROVAL TESTS PASSED'
