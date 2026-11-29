-- =====================================================================
-- 1) Admins may READ all members' content (never modify it).
-- 2) Terms acceptance is recorded at sign-up (terms disclose admin access).
-- =====================================================================

-- ---------- Admin read access ---------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'kitchen_equipment', 'recipes', 'recipe_versions', 'recipe_components', 'recipe_ingredients',
    'recipe_steps', 'step_ingredients', 'cooking_sessions', 'restaurants', 'restaurant_awards',
    'restaurant_visits', 'visit_courses', 'visit_ratings', 'inspirations', 'entity_links', 'menus',
    'menu_courses', 'media', 'ai_conversations', 'ai_messages', 'ai_usage']
  loop
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select public.is_admin()))',
      t || '_admin_read', t);
  end loop;
end $$;

create policy profiles_admin_read on public.profiles for select to authenticated
  using ((select public.is_admin()));

create policy media_admin_read on storage.objects for select to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));

-- ---------- Terms acceptance ---------------------------------------------
alter table public.profiles
  add column terms_version     text,
  add column terms_accepted_at timestamptz;

-- The app sends options.data.terms_version on sign-up after the checkbox
-- was ticked. Sign-ups without accepted terms stay pending and are shown
-- as such to the admin.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  is_owner boolean := lower(coalesce(new.email, '')) = (select lower(owner_email) from public.app_config);
  terms    text    := nullif(new.raw_user_meta_data ->> 'terms_version', '');
begin
  insert into public.profiles (id, email, status, role, decided_at, terms_version, terms_accepted_at)
  values (
    new.id,
    new.email,
    case when is_owner then 'approved'::public.access_status else 'pending'::public.access_status end,
    case when is_owner then 'admin'::public.app_role else 'member'::public.app_role end,
    case when is_owner then now() end,
    terms,
    case when terms is not null then now() end)
  on conflict (id) do nothing;
  return new;
end $$;

drop function public.list_access_requests();
create function public.list_access_requests()
returns table (id uuid, email text, status public.access_status, role public.app_role, created_at timestamptz,
               decided_at timestamptz, terms_version text, terms_accepted_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Nur Administratoren' using errcode = '42501';
  end if;
  return query
    select p.id, p.email, p.status, p.role, p.created_at, p.decided_at, p.terms_version, p.terms_accepted_at
      from public.profiles p
     order by (p.status = 'pending') desc, p.created_at desc;
end $$;
revoke execute on function public.list_access_requests() from public, anon;
grant execute on function public.list_access_requests() to authenticated;
