-- RLS & integrity tests against plain PostgreSQL + supabase_shim.sql.
-- Each block raises an exception if an expectation fails.
\set ON_ERROR_STOP 1
insert into auth.users values
  ('11111111-1111-1111-1111-111111111111', 'a@test'),
  ('22222222-2222-2222-2222-222222222222', 'b@test');

do $$ begin
  assert (select count(*) from public.profiles) = 2, 'profiles not auto-created';
end $$;
-- Both test users are approved for the data-isolation tests (see approval_test.sql for the gate itself).
update public.profiles set status = 'approved' where id in
  ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');

-- ---------- User A creates data
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false) \g /dev/null

begin;
insert into public.recipes (id, title, cuisine, description, tags) values
  ('a0000000-0000-0000-0000-000000000001', 'Kalbsbäckchen mit Selleriepüree', 'Schweizer Küche',
   'Geschmorte Bäckchen, Sellerie, Jus', '{Herbst}');
insert into public.recipe_versions (id, recipe_id, version_number, state, servings) values
  ('a0000000-0000-0000-0000-000000000011', 'a0000000-0000-0000-0000-000000000001', 1, 'active', 4);
update public.recipes set current_version_id = 'a0000000-0000-0000-0000-000000000011'
  where id = 'a0000000-0000-0000-0000-000000000001';
insert into public.recipe_components (id, version_id, name, kind) values
  ('a0000000-0000-0000-0000-000000000021', 'a0000000-0000-0000-0000-000000000011', 'Selleriepüree', 'puree');
insert into public.recipe_ingredients (id, component_id, name, quantity, unit) values
  ('a0000000-0000-0000-0000-000000000031', 'a0000000-0000-0000-0000-000000000021', 'Knollensellerie', 400, 'g');
insert into public.recipe_steps (id, component_id, title, temperature_c) values
  ('a0000000-0000-0000-0000-000000000041', 'a0000000-0000-0000-0000-000000000021', 'Sellerie weich kochen', 98);
insert into public.step_ingredients (step_id, ingredient_id) values
  ('a0000000-0000-0000-0000-000000000041', 'a0000000-0000-0000-0000-000000000031');
commit;

-- Full-text search (German stemming)
do $$ begin
  assert (select count(*) from public.recipes where search @@ websearch_to_tsquery('german', 'Sellerie')) = 1,
    'full-text search failed';
end $$;

-- Only one active version per recipe
do $$ begin
  begin
    insert into public.recipe_versions (recipe_id, version_number, state)
      values ('a0000000-0000-0000-0000-000000000001', 2, 'active');
    raise exception 'second active version was allowed';
  exception when unique_violation then null;
  end;
end $$;

-- An AI proposal is allowed alongside the active version
insert into public.recipe_versions (recipe_id, version_number, state, origin, parent_version_id)
  values ('a0000000-0000-0000-0000-000000000001', 2, 'proposal', 'ai_proposal', 'a0000000-0000-0000-0000-000000000011');

insert into public.restaurants (id, name, city, country_code, status) values
  ('a0000000-0000-0000-0000-000000000051', 'Testlokal', 'Zürich', 'CH', 'wishlist');
insert into public.restaurant_visits (id, restaurant_id, visited_on, spend_chf) values
  ('a0000000-0000-0000-0000-000000000061', 'a0000000-0000-0000-0000-000000000051', '2026-11-20', 245.50);
insert into public.visit_ratings (visit_id, taste, overall) values ('a0000000-0000-0000-0000-000000000061', 9, 9);
insert into public.entity_links (from_type, from_id, to_type, to_id, relation) values
  ('visit', 'a0000000-0000-0000-0000-000000000061', 'recipe', 'a0000000-0000-0000-0000-000000000001', 'inspired');
insert into public.media (entity, entity_id, storage_path) values
  ('recipe', 'a0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111/recipe/cover.jpg');
insert into storage.objects (bucket_id, name) values ('media', '11111111-1111-1111-1111-111111111111/recipe/cover.jpg');

-- Media path must start with own user id
do $$ begin
  begin
    insert into public.media (entity, entity_id, storage_path) values
      ('recipe', 'a0000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222/x.jpg');
    raise exception 'foreign media path accepted';
  exception when check_violation then null;
  end;
end $$;

-- ai_usage is server-only
do $$ begin
  begin
    insert into public.ai_usage (user_id, feature, model) values ('11111111-1111-1111-1111-111111111111', 'x', 'y');
    raise exception 'client could write ai_usage';
  exception when insufficient_privilege then null;
  end;
end $$;

-- ---------- User B must see nothing and cannot attach to A's rows
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false) \g /dev/null

do $$
declare n int;
begin
  select (select count(*) from public.recipes) + (select count(*) from public.recipe_versions)
       + (select count(*) from public.recipe_components) + (select count(*) from public.recipe_ingredients)
       + (select count(*) from public.recipe_steps) + (select count(*) from public.restaurants)
       + (select count(*) from public.restaurant_visits) + (select count(*) from public.visit_ratings)
       + (select count(*) from public.entity_links) + (select count(*) from public.media)
       + (select count(*) from storage.objects) + (select count(*) from public.profiles)
    into n;
  assert n = 1, format('user B sees %s foreign rows (expected only own profile)', n - 1);
end $$;

do $$ begin
  begin
    insert into public.recipe_components (version_id, name)
      values ('a0000000-0000-0000-0000-000000000011', 'Fremde Komponente');
    raise exception 'B attached a component to A''s version';
  exception when foreign_key_violation then null;
  end;
end $$;

do $$ begin
  begin
    insert into public.recipes (user_id, title) values ('11111111-1111-1111-1111-111111111111', 'Untergeschoben');
    raise exception 'B inserted a row owned by A';
  exception when insufficient_privilege then null;
  end;
end $$;

do $$
declare n int;
begin
  update public.recipes set title = 'gehackt' where id = 'a0000000-0000-0000-0000-000000000001';
  get diagnostics n = row_count;
  assert n = 0, 'B updated A''s recipe';
  delete from public.restaurants;
  get diagnostics n = row_count;
  assert n = 0, 'B deleted A''s restaurants';
end $$;

-- ---------- Anonymous users see nothing
reset role;
set role anon;
do $$ begin
  assert (select count(*) from public.recipes) = 0, 'anon could read recipes';
  assert (select count(*) from public.profiles) = 0, 'anon could read profiles';
  begin
    insert into public.recipes (user_id, title) values ('22222222-2222-2222-2222-222222222222', 'anon');
    raise exception 'anon could insert';
  exception when insufficient_privilege or not_null_violation then null;
  end;
end $$;
reset role;

-- ---------- Cascade: deleting the auth user removes all data
delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
do $$ begin
  assert (select count(*) from public.recipes) = 0, 'cascade delete failed (recipes)';
  assert (select count(*) from public.recipe_ingredients) = 0, 'cascade delete failed (ingredients)';
  assert (select count(*) from public.restaurant_visits) = 0, 'cascade delete failed (visits)';
end $$;

\echo 'ALL RLS TESTS PASSED'
