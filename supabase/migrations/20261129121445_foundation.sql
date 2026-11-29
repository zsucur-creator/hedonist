-- =====================================================================
-- HEDONIST – Foundation schema (Phase 1)
-- Relational model for all modules. Every row belongs to exactly one
-- user; Row Level Security restricts all access to the owner.
-- Child tables carry user_id plus a composite FK (parent_id, user_id),
-- so a row can never be attached to another user's parent.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Enums ----------------------------------------------------
create type public.recipe_status as enum ('idea', 'development', 'tested', 'final');
create type public.version_origin as enum ('manual', 'ai_proposal', 'import', 'cooking_feedback', 'duplicate');
create type public.version_state as enum ('draft', 'proposal', 'active', 'superseded', 'rejected');
create type public.component_kind as enum ('main', 'sauce', 'puree', 'vegetable', 'garnish', 'crunch', 'oil_emulsion', 'other');
create type public.heat_level as enum ('none', 'low', 'medium_low', 'medium', 'medium_high', 'high');
create type public.cooking_status as enum ('planning', 'mise_en_place', 'cooking', 'paused', 'finished', 'abandoned');
create type public.restaurant_status as enum ('discovered', 'wishlist', 'visit_planned', 'reserved', 'visited', 'favorite', 'revisit');
create type public.award_guide as enum ('michelin', 'gaultmillau', 'other');
create type public.inspiration_kind as enum (
  'dish', 'restaurant_dish', 'photo', 'flavor_pairing', 'technique', 'plating', 'ingredient',
  'texture', 'sauce', 'fermentation', 'article', 'book', 'video', 'idea');
create type public.entity_type as enum (
  'recipe', 'recipe_version', 'restaurant', 'visit', 'visit_course', 'inspiration', 'menu');
create type public.menu_status as enum ('draft', 'planned', 'done');
create type public.ai_role as enum ('user', 'assistant', 'system');

-- ---------- Helpers --------------------------------------------------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------- Profile & settings ---------------------------------------
create table public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  display_name    text,
  locale          text not null default 'de-CH',
  timezone        text not null default 'Europe/Zurich',
  currency        char(3) not null default 'CHF',
  ai_monthly_budget_chf numeric(8,2) not null default 10.00 check (ai_monthly_budget_chf >= 0),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.kitchen_equipment (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (length(name) between 1 and 120),
  category    text,
  quantity    smallint not null default 1 check (quantity > 0),
  notes       text,
  created_at  timestamptz not null default now()
);

-- ---------- Recipes ----------------------------------------------------
create table public.recipes (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title              text not null check (length(title) between 1 and 200),
  description        text,
  category           text,
  cuisine            text,
  difficulty         smallint check (difficulty between 1 and 5),
  status             public.recipe_status not null default 'idea',
  is_favorite        boolean not null default false,
  personal_rating    numeric(2,1) check (personal_rating between 0 and 5),
  source             text,
  inspiration_note   text,
  tags               text[] not null default '{}',
  current_version_id uuid,
  archived_at        timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  search             tsvector generated always as (
    setweight(to_tsvector('german', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('german', coalesce(cuisine, '') || ' ' || coalesce(category, '')), 'B') ||
    setweight(to_tsvector('german', coalesce(description, '')), 'C')
  ) stored,
  unique (id, user_id)
);
create index recipes_user_idx on public.recipes (user_id, updated_at desc);
create index recipes_search_idx on public.recipes using gin (search);
create index recipes_tags_idx on public.recipes using gin (tags);

-- A version is a full snapshot of the recipe content. AI proposals are
-- stored as state = 'proposal' and never replace the active version
-- unless the owner explicitly accepts them.
create table public.recipe_versions (
  id                uuid primary key default gen_random_uuid(),
  recipe_id         uuid not null,
  user_id           uuid not null default auth.uid(),
  version_number    integer not null check (version_number > 0),
  label             text,
  origin            public.version_origin not null default 'manual',
  state             public.version_state not null default 'draft',
  parent_version_id uuid references public.recipe_versions (id) on delete set null,
  change_summary    text,
  servings          smallint not null default 4 check (servings between 1 and 500),
  prep_minutes      integer check (prep_minutes >= 0),
  cook_minutes      integer check (cook_minutes >= 0),
  rest_minutes      integer check (rest_minutes >= 0),
  test_notes        text,
  rating            numeric(2,1) check (rating between 0 and 5),
  created_at        timestamptz not null default now(),
  unique (recipe_id, version_number),
  unique (id, user_id),
  foreign key (recipe_id, user_id) references public.recipes (id, user_id) on delete cascade
);
-- At most one active version per recipe.
create unique index recipe_versions_one_active on public.recipe_versions (recipe_id) where state = 'active';

alter table public.recipes
  add constraint recipes_current_version_fk
  foreign key (current_version_id, user_id) references public.recipe_versions (id, user_id)
  on delete set null (current_version_id) deferrable initially deferred;

create table public.recipe_components (
  id            uuid primary key default gen_random_uuid(),
  version_id    uuid not null,
  user_id       uuid not null default auth.uid(),
  position      integer not null default 0,
  name          text not null,
  kind          public.component_kind not null default 'other',
  prep_minutes  integer check (prep_minutes >= 0),
  cook_minutes  integer check (cook_minutes >= 0),
  rest_minutes  integer check (rest_minutes >= 0),
  notes         text,
  unique (id, user_id),
  foreign key (version_id, user_id) references public.recipe_versions (id, user_id) on delete cascade
);
create index recipe_components_version_idx on public.recipe_components (version_id, position);

create table public.recipe_ingredients (
  id            uuid primary key default gen_random_uuid(),
  component_id  uuid not null,
  user_id       uuid not null default auth.uid(),
  position      integer not null default 0,
  name          text not null,
  quantity      numeric(12,3) check (quantity >= 0),
  unit          text,               -- metric: g, kg, ml, l, Stk, EL, TL, Prise ...
  preparation   text,               -- e.g. «fein gewürfelt»
  is_optional   boolean not null default false,
  scalable      boolean not null default true,   -- false for e.g. «1 Prise Salz»
  alternatives  jsonb not null default '[]'::jsonb
                check (jsonb_typeof(alternatives) = 'array'),
  unique (id, user_id),
  foreign key (component_id, user_id) references public.recipe_components (id, user_id) on delete cascade
);
create index recipe_ingredients_component_idx on public.recipe_ingredients (component_id, position);

create table public.recipe_steps (
  id                      uuid primary key default gen_random_uuid(),
  component_id            uuid not null,
  user_id                 uuid not null default auth.uid(),
  position                integer not null default 0,
  title                   text not null,
  description             text,
  duration_minutes        numeric(7,2) check (duration_minutes >= 0),
  is_passive              boolean not null default false, -- e.g. resting, chilling: allows parallel work
  temperature_c           numeric(5,1) check (temperature_c between -80 and 500),
  heat_level              public.heat_level,
  technique               text,
  equipment               text[] not null default '{}',
  depends_on              uuid[] not null default '{}',   -- step ids within the same version
  timer_seconds           integer check (timer_seconds > 0),
  quality_markers         text,
  critical_control_points text,
  common_mistakes         text,
  fixes                   text,
  chef_note               text,
  unique (id, user_id),
  foreign key (component_id, user_id) references public.recipe_components (id, user_id) on delete cascade
);
create index recipe_steps_component_idx on public.recipe_steps (component_id, position);

create table public.step_ingredients (
  step_id           uuid not null,
  ingredient_id     uuid not null,
  user_id           uuid not null default auth.uid(),
  quantity_override numeric(12,3) check (quantity_override >= 0),
  primary key (step_id, ingredient_id),
  foreign key (step_id, user_id) references public.recipe_steps (id, user_id) on delete cascade,
  foreign key (ingredient_id, user_id) references public.recipe_ingredients (id, user_id) on delete cascade
);

-- ---------- Cooking sessions ------------------------------------------
create table public.cooking_sessions (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid(),
  recipe_id          uuid not null,
  version_id         uuid not null,
  servings           smallint not null check (servings between 1 and 500),
  target_serve_at    timestamptz,
  status             public.cooking_status not null default 'planning',
  current_step_id    uuid,
  completed_step_ids uuid[] not null default '{}',
  mise_en_place      jsonb not null default '[]'::jsonb,  -- generated task list incl. done flags
  timers             jsonb not null default '[]'::jsonb,  -- running/paused timers (persisted progress)
  started_at         timestamptz,
  finished_at        timestamptz,
  rating             numeric(2,1) check (rating between 0 and 5),
  taste_notes        text,
  texture_notes      text,
  issues             text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (id, user_id),
  foreign key (recipe_id, user_id) references public.recipes (id, user_id) on delete cascade,
  foreign key (version_id, user_id) references public.recipe_versions (id, user_id) on delete cascade
);
create index cooking_sessions_user_idx on public.cooking_sessions (user_id, created_at desc);

-- ---------- Restaurants -----------------------------------------------
create table public.restaurants (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name            text not null check (length(name) between 1 and 200),
  address         text,
  postal_code     text,
  city            text,
  region          text,
  country_code    char(2),
  latitude        double precision check (latitude between -90 and 90),
  longitude       double precision check (longitude between -180 and 180),
  website         text,
  reservation_url text,
  phone           text,
  email           text,
  chef            text,
  cuisine         text,
  price_level     smallint check (price_level between 1 and 4),
  status          public.restaurant_status not null default 'discovered',
  is_favorite     boolean not null default false,
  notes           text,
  tags            text[] not null default '{}',
  info_source     text,            -- where the factual data came from
  info_checked_on date,            -- when it was last verified
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (id, user_id)
);
create index restaurants_user_idx on public.restaurants (user_id, status);

-- Awards are always stored with source and verification date;
-- the app never invents them.
create table public.restaurant_awards (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  user_id       uuid not null default auth.uid(),
  guide         public.award_guide not null,
  award         text not null,          -- e.g. «2 Sterne», «17 Punkte»
  year          smallint check (year between 1900 and 2100),
  source_url    text,
  verified_on   date,
  note          text,
  foreign key (restaurant_id, user_id) references public.restaurants (id, user_id) on delete cascade
);

create table public.restaurant_visits (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  user_id       uuid not null default auth.uid(),
  visited_on    date not null,
  occasion      text,
  companions    text,
  menu_name     text,
  drinks        text,
  wine_pairing  boolean not null default false,
  spend_chf     numeric(10,2) check (spend_chf >= 0),
  impressions   text,
  created_at    timestamptz not null default now(),
  unique (id, user_id),
  foreign key (restaurant_id, user_id) references public.restaurants (id, user_id) on delete cascade
);
create index restaurant_visits_idx on public.restaurant_visits (restaurant_id, visited_on desc);

create table public.visit_courses (
  id          uuid primary key default gen_random_uuid(),
  visit_id    uuid not null,
  user_id     uuid not null default auth.uid(),
  position    integer not null default 0,
  name        text not null,
  description text,
  notes       text,
  rating      smallint check (rating between 1 and 10),
  unique (id, user_id),
  foreign key (visit_id, user_id) references public.restaurant_visits (id, user_id) on delete cascade
);

create table public.visit_ratings (
  visit_id        uuid primary key,
  user_id         uuid not null default auth.uid(),
  taste           smallint check (taste between 1 and 10),
  creativity      smallint check (creativity between 1 and 10),
  product_quality smallint check (product_quality between 1 and 10),
  craftsmanship   smallint check (craftsmanship between 1 and 10),
  presentation    smallint check (presentation between 1 and 10),
  service         smallint check (service between 1 and 10),
  ambience        smallint check (ambience between 1 and 10),
  value           smallint check (value between 1 and 10),
  overall         smallint check (overall between 1 and 10),
  foreign key (visit_id, user_id) references public.restaurant_visits (id, user_id) on delete cascade
);

-- ---------- Inspiration & cross-module links ----------------------------
create table public.inspirations (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind         public.inspiration_kind not null default 'idea',
  title        text not null check (length(title) between 1 and 200),
  body         text,
  source_url   text,
  source_label text,
  tags         text[] not null default '{}',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index inspirations_user_idx on public.inspirations (user_id, created_at desc);

-- Generic, directed links: e.g. visit → inspiration → recipe.
create table public.entity_links (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  from_type  public.entity_type not null,
  from_id    uuid not null,
  to_type    public.entity_type not null,
  to_id      uuid not null,
  relation   text not null default 'related',  -- inspired_by, developed_into, served_at ...
  note       text,
  created_at timestamptz not null default now(),
  unique (user_id, from_type, from_id, to_type, to_id, relation),
  check (not (from_type = to_type and from_id = to_id))
);
create index entity_links_from_idx on public.entity_links (user_id, from_type, from_id);
create index entity_links_to_idx on public.entity_links (user_id, to_type, to_id);

-- ---------- Menus -------------------------------------------------------
create table public.menus (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title        text not null check (length(title) between 1 and 200),
  occasion     text,
  guests       smallint not null default 2 check (guests between 1 and 500),
  event_at     timestamptz,
  season       text,
  status       public.menu_status not null default 'draft',
  drinks_notes text,
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (id, user_id)
);

create table public.menu_courses (
  id                   uuid primary key default gen_random_uuid(),
  menu_id              uuid not null,
  user_id              uuid not null default auth.uid(),
  position             integer not null default 0,
  title                text not null,
  recipe_id            uuid,
  version_id           uuid,
  serve_offset_minutes integer,    -- relative to menus.event_at
  beverage             text,
  notes                text,
  foreign key (menu_id, user_id) references public.menus (id, user_id) on delete cascade,
  foreign key (recipe_id, user_id) references public.recipes (id, user_id) on delete set null (recipe_id),
  foreign key (version_id, user_id) references public.recipe_versions (id, user_id) on delete set null (version_id)
);

-- ---------- Media (Supabase Storage references) --------------------------
create table public.media (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entity      public.entity_type not null,
  entity_id   uuid not null,
  role        text not null default 'gallery',   -- cover, gallery, step, menu_card
  storage_path text not null,                    -- <user_id>/<entity>/<file>
  caption     text,
  position    integer not null default 0,
  created_at  timestamptz not null default now(),
  check (split_part(storage_path, '/', 1) = user_id::text)
);
create index media_entity_idx on public.media (user_id, entity, entity_id, position);

-- ---------- AI: conversations & cost control -----------------------------
create table public.ai_conversations (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  context_type public.entity_type,
  context_id   uuid,
  title        text,
  created_at   timestamptz not null default now(),
  unique (id, user_id)
);

create table public.ai_messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  user_id         uuid not null default auth.uid(),
  role            public.ai_role not null,
  content         text not null,
  -- provenance: which parts are stored facts, external research or AI suggestions
  provenance      jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now(),
  foreign key (conversation_id, user_id) references public.ai_conversations (id, user_id) on delete cascade
);

-- Written by the server only (service role); users may read their own usage.
create table public.ai_usage (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users (id) on delete cascade,
  feature            text not null,
  model              text not null,
  input_tokens       integer not null default 0,
  output_tokens      integer not null default 0,
  cost_usd_estimate  numeric(10,5) not null default 0,
  created_at         timestamptz not null default now()
);
create index ai_usage_user_month_idx on public.ai_usage (user_id, created_at);

-- ---------- updated_at triggers --------------------------------------
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
create trigger recipes_updated before update on public.recipes for each row execute function public.set_updated_at();
create trigger cooking_sessions_updated before update on public.cooking_sessions for each row execute function public.set_updated_at();
create trigger restaurants_updated before update on public.restaurants for each row execute function public.set_updated_at();
create trigger inspirations_updated before update on public.inspirations for each row execute function public.set_updated_at();
create trigger menus_updated before update on public.menus for each row execute function public.set_updated_at();

-- ---------- Profile on sign-up ---------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Row Level Security ----------------------------------------
alter table public.profiles enable row level security;
create policy profiles_owner on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

do $$
declare t text;
begin
  foreach t in array array[
    'kitchen_equipment', 'recipes', 'recipe_versions', 'recipe_components', 'recipe_ingredients',
    'recipe_steps', 'step_ingredients', 'cooking_sessions', 'restaurants', 'restaurant_awards',
    'restaurant_visits', 'visit_courses', 'visit_ratings', 'inspirations', 'entity_links', 'menus',
    'menu_courses', 'media', 'ai_conversations', 'ai_messages']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',
      t || '_owner', t);
  end loop;
end $$;

alter table public.ai_usage enable row level security;
create policy ai_usage_read_own on public.ai_usage for select to authenticated
  using (user_id = (select auth.uid()));
-- no insert/update/delete policy: only the service role (server) writes usage.

-- Monthly AI spend for the current user (used for budget checks in the UI).
create or replace view public.ai_usage_current_month with (security_invoker = true) as
  select user_id,
         sum(input_tokens)       as input_tokens,
         sum(output_tokens)      as output_tokens,
         sum(cost_usd_estimate)  as cost_usd_estimate
    from public.ai_usage
   where created_at >= date_trunc('month', now() at time zone 'Europe/Zurich') at time zone 'Europe/Zurich'
   group by user_id;
