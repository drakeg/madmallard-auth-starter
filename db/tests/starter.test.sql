-- Any failed assert stops psql (ON_ERROR_STOP) and fails the run.
\set old '''00000000-0000-0000-0000-000000000001'''
\set boss '''00000000-0000-0000-0000-000000000002'''
\set amy '''00000000-0000-0000-0000-000000000003'''
\set bob '''00000000-0000-0000-0000-000000000004'''

create function pg_temp.denied(stmt text, pattern text default 'not allowed|permission denied|row-level security') returns void
language plpgsql as $$
begin
  begin execute stmt;
  exception when others then
    if sqlerrm ~ pattern then return; end if;
    raise exception 'wrong error for [%]: %', stmt, sqlerrm;
  end;
  raise exception 'should have been refused: %', stmt;
end $$;
grant execute on function pg_temp.denied(text, text) to public;

-- Existing user (inserted before the migration) got a plain profile.
do $$ begin
  assert (select count(*) = 1 and not bool_or(is_admin) from public.profiles), 'backfill';
  assert not public.admin_exists(), 'no admin on a fresh install';
end $$;

-- A normal sign-up is never admin. First setup is; the second is not.
insert into app_auth.users (id, email, raw_user_meta_data) values (:amy, 'Amy@Example.com', '{"name":"Amy","utm_source":"facebook","variant":"b"}');
do $$ begin assert not public.admin_exists(), 'normal sign-up must not claim admin'; end $$;
insert into app_auth.users (id, email, raw_user_meta_data, email_confirmed_at) values (:boss, 'boss@example.com', '{"setup_admin":"true"}', now());
insert into app_auth.users (id, email, raw_user_meta_data) values (:bob, 'bob@example.com', '{"setup_admin":"true","utm_source":"<script>","variant":"zzz"}');
do $$ begin
  assert (select array_agg(email) = '{boss@example.com}' from public.profiles where is_admin and is_owner), 'only the first setup wins';
  assert (select name = 'Amy' and email = 'amy@example.com' from public.profiles where email like 'amy%'), 'name and lowercase email';
  assert (select count(*) = 1 from public.registrations where source = 'facebook' and variant = 'b'), 'attribution kept';
  assert (select count(*) = 2 from public.registrations), 'owner setup is not counted';
  assert (select count(*) = 0 from public.registrations where source like '%script%'), 'bad metadata dropped';
end $$;

-- anon: insert-only on two tables, admin_exists() and nothing else.
set role app_anon;
select set_config('app.user_id', '', false);
insert into public.page_views (path, source, variant) values ('/', 'facebook', 'b'), ('/', null, 'a'), ('/privacy', null, 'a');
insert into public.removal_requests (email) values ('amy@example.com'), ('boss@example.com'), ('lead@example.com');
do $$ begin
  assert (select count(*) = 1 from public.app_settings), 'settings are public';
  assert public.admin_exists(), 'anon can ask whether setup is done';
  perform pg_temp.denied(s) from unnest(array[
    'select * from public.profiles', 'select * from public.registrations', 'select * from public.page_views',
    'select * from public.removal_requests', 'select * from public.admin_users()', 'select public.is_admin()',
    'select * from app_auth.users', 'select * from app_auth.sessions', 'select * from public.app_migrations',
    'select * from public.admin_audit', 'update public.app_settings set app_name = ''x''', 'select public.log_admin(''x'')',
    'select public.delete_email_data(''lead@example.com'')', 'select public.clean_tag(''a'',''a'')',
    'insert into public.removal_requests (email, handled_at) values (''x@example.com'', now())',
    'insert into public.profiles (id, email, is_admin) values (gen_random_uuid(), ''x@example.com'', true)']) s;
end $$;
reset role;

-- Signed-in non-admin: own row only, name only, no admin anything.
set role app_user;
select set_config('app.user_id', :amy, false);
do $$ begin
  assert (select count(*) = 1 from public.profiles), 'sees only own profile';
  assert (select count(*) = 0 from public.registrations), 'no registrations';
  assert (select count(*) = 0 from public.page_views), 'no page views';
  assert (select count(*) = 0 from public.removal_requests), 'no removal requests';
  assert not public.is_admin() and public.is_active(), 'active, not admin';
  perform pg_temp.denied(s) from unnest(array[
    'select * from app_auth.users', 'update app_auth.users set password_hash = null', 'select * from app_auth.tokens',
    'update public.profiles set is_admin = true', 'update public.profiles set disabled_at = null',
    'update public.profiles set is_owner = true', 'update public.app_settings set app_name = ''x''',
    'select public.admin_set_admin(app_auth.uid(), true)', 'select * from public.admin_activity()', 'select public.log_admin(''x'')',
    'select public.admin_save_settings(''x'', null, null, null, 7, true)', 'delete from public.profiles', 'select * from public.admin_users()', 'select * from public.admin_stats()',
    'select public.admin_set_disabled(gen_random_uuid(), true)', 'select public.admin_handle_removal(1, true)',
    'select public.delete_email_data(''lead@example.com'')', 'select public.starter_handle_new_user()']) s;
end $$;
update public.profiles set name = 'Amy B';
reset role;
do $$ begin assert (select count(*) = 1 from public.profiles where name = 'Amy B'), 'only own name changed'; end $$;

-- Admin.
set role app_user;
select set_config('app.user_id', :boss, false);
do $$ begin
  assert (select count(*) = 4 from public.admin_users()), 'admin sees everyone';
  assert (select count(*) = 1 from public.admin_users('amy')), 'search';
  assert (select views = 1 and registrations = 1 from public.admin_stats(30) where source = 'facebook'), 'stats join';
  assert (select sum(views) = 2 from public.admin_stats(30)), 'only front-page views count';
  perform pg_temp.denied('select public.admin_set_disabled(app_auth.uid(), true)', 'your own account');
  perform pg_temp.denied('select public.admin_set_disabled(gen_random_uuid(), true)', 'user not found');
end $$;
select public.admin_set_disabled(:bob, true);
reset role;
do $$ begin
  assert (select isfinite(banned_until) and banned_until > now() from app_auth.users where email = 'bob@example.com'), 'banned';
end $$;

-- A disabled user with a live token is not active and can't write.
set role app_user;
select set_config('app.user_id', :bob, false);
update public.profiles set name = 'still here';
do $$ begin assert not public.is_active(), 'disabled is not active'; end $$;
select set_config('app.user_id', :boss, false);
select public.admin_set_disabled(:bob, false);
do $$
declare r record;
begin
  -- Removal: a user, an admin (refused, stays open), and an email that only exists in leads.
  select id into r from public.removal_requests where email = 'amy@example.com';
  perform public.admin_handle_removal(r.id, true);
  select id into r from public.removal_requests where email = 'boss@example.com';
  perform pg_temp.denied(format('select public.admin_handle_removal(%s, true)', r.id), 'admin account');
  assert (select handled_at is null from public.removal_requests where email = 'boss@example.com'), 'refused request stays open';
  select id into r from public.removal_requests where email = 'lead@example.com';
  perform public.admin_handle_removal(r.id, true);
end $$;
reset role;
do $$ begin
  assert (select name = '' and disabled_at is null from public.profiles where email = 'bob@example.com'), 'write blocked while disabled; re-enabled after';
  assert (select banned_until is null from app_auth.users where email = 'bob@example.com'), 'unbanned';
  assert not exists (select 1 from app_auth.users where lower(email) = 'amy@example.com'), 'account deleted';
  assert not exists (select 1 from public.profiles where email = 'amy@example.com'), 'profile cascades';
  assert (select count(*) = 1 from public.registrations where user_id is null and source = 'facebook'), 'attribution kept without the user';
  assert (select count(*) = 1 from public.leads), 'only the matching lead deleted';
end $$;

-- Email change follows through.
update app_auth.users set email = 'Bobby@Example.com' where id = :bob;
do $$ begin assert (select count(*) = 1 from public.profiles where email = 'bobby@example.com'), 'email sync'; end $$;

-- Roles: the owner delegates; an ordinary admin can't touch roles or other admins.
insert into app_auth.users (id, email) values (:amy, 'amy2@example.com');
set role app_user;
select set_config('app.user_id', :boss, false);
select public.admin_set_admin(:bob, true);
select public.admin_set_admin(:amy, true);
do $$ begin perform pg_temp.denied('select public.admin_set_admin(app_auth.uid(), false)', 'is an owner'); end $$;
select set_config('app.user_id', :bob, false);
do $$ begin
  assert public.is_admin() and not public.is_owner(), 'delegated admin is not owner';
  perform pg_temp.denied(format('select public.admin_set_admin(%L, false)', id)) from public.admin_users() u, lateral (select u.user_id id) x;
  perform pg_temp.denied(format('select public.admin_set_disabled(%L, true)', u.user_id), 'only the owner') from public.admin_users() u where u.is_admin and u.user_id <> app_auth.uid();
end $$;

-- Settings persist, bad values are refused, and closing sign-ups is enforced in the database.
select public.admin_save_settings(' Acme ', '', '#112233', 'help@acme.com', 14, false);
do $$ begin
  assert (select app_name = 'Acme' and logo_url is null and removal_days = 14 from public.app_settings), 'settings saved';
  perform pg_temp.denied(s, 'check constraint') from unnest(array[
    'select public.admin_save_settings(''x'', ''javascript:alert(1)'', null, null, 7, true)',
    'select public.admin_save_settings(''x'', null, ''red;}'', null, 7, true)',
    'select public.admin_save_settings(''x'', null, null, ''nope'', 7, true)']) s;
  assert (select count(*) >= 6 from public.admin_activity()), 'activity recorded';
  assert not exists (select 1 from public.admin_audit where detail like '%@%'), 'no emails in the log';
end $$;
reset role;
do $$ begin perform pg_temp.denied('insert into app_auth.users (email) values (''late@example.com'')', 'signups are closed'); end $$;

-- Removing an admin takes effect at once.
set role app_user;
select set_config('app.user_id', :boss, false);
select public.admin_set_admin(:bob, false);
select set_config('app.user_id', :bob, false);
do $$ begin perform pg_temp.denied('select * from public.admin_users()'); end $$;
reset role;
