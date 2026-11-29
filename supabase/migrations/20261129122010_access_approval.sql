-- =====================================================================
-- Access approval
-- Anyone may sign up, but only APPROVED users can read or write data.
-- The owner (configured e-mail) is approved automatically and becomes
-- admin; admins approve or reject other users. Enforced by RLS.
-- =====================================================================

create type public.access_status as enum ('pending', 'approved', 'rejected');
create type public.app_role as enum ('member', 'admin');

alter table public.profiles
  add column email        text,
  add column status       public.access_status not null default 'pending',
  add column role         public.app_role not null default 'member',
  add column decided_at   timestamptz,
  add column decided_by   uuid references auth.users (id) on delete set null;

-- Private configuration, not reachable through the API.
create table public.app_config (
  id          boolean primary key default true check (id),
  owner_email text not null
);
alter table public.app_config enable row level security;
revoke all on public.app_config from anon, authenticated;
insert into public.app_config (owner_email) values ('zsucur@icloud.com');

-- New users: owner → approved admin, everyone else → pending.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  is_owner boolean := lower(coalesce(new.email, '')) = (select lower(owner_email) from public.app_config);
begin
  insert into public.profiles (id, email, status, role, decided_at)
  values (
    new.id,
    new.email,
    case when is_owner then 'approved'::public.access_status else 'pending'::public.access_status end,
    case when is_owner then 'admin'::public.app_role else 'member'::public.app_role end,
    case when is_owner then now() end)
  on conflict (id) do nothing;
  return new;
end $$;

-- Backfill existing profiles (none expected, but keep it correct).
update public.profiles p set email = u.email from auth.users u where u.id = p.id;
update public.profiles set status = 'approved', role = 'admin', decided_at = now()
  where lower(email) = (select lower(owner_email) from public.app_config);

-- ---------- Helpers used by RLS -------------------------------------------
create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'approved');
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'approved' and role = 'admin');
$$;

revoke execute on function public.is_approved(), public.is_admin() from public, anon;
grant execute on function public.is_approved(), public.is_admin() to authenticated;

-- ---------- Re-create owner policies with the approval gate -------------
do $$
declare t text;
begin
  foreach t in array array[
    'kitchen_equipment', 'recipes', 'recipe_versions', 'recipe_components', 'recipe_ingredients',
    'recipe_steps', 'step_ingredients', 'cooking_sessions', 'restaurants', 'restaurant_awards',
    'restaurant_visits', 'visit_courses', 'visit_ratings', 'inspirations', 'entity_links', 'menus',
    'menu_courses', 'media', 'ai_conversations', 'ai_messages']
  loop
    execute format('drop policy %I on public.%I', t || '_owner', t);
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (user_id = (select auth.uid()) and (select public.is_approved()))
         with check (user_id = (select auth.uid()) and (select public.is_approved()))',
      t || '_owner', t);
  end loop;
end $$;

drop policy ai_usage_read_own on public.ai_usage;
create policy ai_usage_read_own on public.ai_usage for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_approved()));

-- Storage: same gate.
drop policy media_owner_select on storage.objects;
drop policy media_owner_insert on storage.objects;
drop policy media_owner_update on storage.objects;
drop policy media_owner_delete on storage.objects;
create policy media_owner_select on storage.objects for select to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.is_approved()));
create policy media_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.is_approved()));
create policy media_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.is_approved()));
create policy media_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.is_approved()));

-- ---------- Profiles ------------------------------------------------------
-- Every signed-in user may read their own profile (to see «pending»).
-- Status/role can never be changed by users themselves.
drop policy profiles_owner on public.profiles;
create policy profiles_read_own on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid()) and (select public.is_approved()))
  with check (id = (select auth.uid()));
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (display_name, locale, timezone, currency, ai_monthly_budget_chf) on public.profiles to authenticated;

-- ---------- Admin functions -----------------------------------------------
create or replace function public.list_access_requests()
returns table (id uuid, email text, status public.access_status, role public.app_role, created_at timestamptz, decided_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Nur Administratoren' using errcode = '42501';
  end if;
  return query
    select p.id, p.email, p.status, p.role, p.created_at, p.decided_at
      from public.profiles p
     order by (p.status = 'pending') desc, p.created_at desc;
end $$;

create or replace function public.set_access_status(target uuid, new_status public.access_status)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Nur Administratoren' using errcode = '42501';
  end if;
  if target = auth.uid() then
    raise exception 'Der eigene Zugang kann nicht geändert werden' using errcode = '42501';
  end if;
  update public.profiles
     set status = new_status, decided_at = now(), decided_by = auth.uid()
   where id = target and role <> 'admin';
  if not found then
    raise exception 'Benutzer nicht gefunden' using errcode = 'P0002';
  end if;
end $$;

revoke execute on function public.list_access_requests(), public.set_access_status(uuid, public.access_status) from public, anon;
grant execute on function public.list_access_requests(), public.set_access_status(uuid, public.access_status) to authenticated;
