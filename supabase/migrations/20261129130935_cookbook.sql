-- =====================================================================
-- Cookbook: full recipe fields, collections, provenance; wine world,
-- freezer/pantry stock and shopping list.
-- =====================================================================

-- ---------- Recipe metadata (not versioned) --------------------------------
create type public.servings_unit as enum ('persons', 'pieces');

alter table public.recipes
  add column original_title     text,
  add column subcategory        text,
  add column collections        text[] not null default '{}',
  add column servings_unit      public.servings_unit not null default 'persons',
  add column servings_label     text,                 -- e.g. «Bruschettas»
  add column is_reconstruction  boolean not null default false,
  add column reconstruction_note text,
  add column restaurant_name    text,
  add column place              text,
  add column memory_date        date,
  add column memories           text,
  add column personal_notes     text,
  add column sources            text[] not null default '{}',
  add column open_fields        text[] not null default '{}',   -- fields explicitly marked «offen»
  add column original_pages     jsonb;                           -- untouched source text (import)

create index recipes_collections_idx on public.recipes using gin (collections);

-- ---------- Versioned recipe content --------------------------------------
alter table public.recipe_versions
  add column total_time_text  text,     -- verbatim time statement, e.g. «15 Minuten + mind. 4 h Gefrierzeit»
  add column plating          text,
  add column tips             text,
  add column wine_pairing     text,
  add column make_ahead       text,
  add column storage          text,     -- Haltbarkeit
  add column freezing         text,     -- Einfrieren & Vakuumieren
  add column stock_batch      jsonb;    -- Vorratssauce: {servings, ingredients[], note}

alter table public.recipe_ingredients
  add column quantity_max  numeric(12,3) check (quantity_max >= 0),
  add column original_text text;        -- verbatim source line

-- ---------- Wine world (prepared) ------------------------------------------
create type public.wine_status as enum ('drunk', 'cellar', 'wishlist');

create table public.wines (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  producer         text,
  name             text not null,
  vintage          smallint check (vintage between 1800 and 2200),
  country          text,
  region           text,
  appellation      text,
  grapes           text[] not null default '{}',
  style            text,
  status           public.wine_status not null default 'wishlist',
  bottles          smallint check (bottles >= 0),
  price            numeric(10,2) check (price >= 0),
  currency         char(3) default 'CHF',
  drink_from       smallint,
  drink_until      smallint,
  personal_rating  numeric(3,1),
  external_ratings jsonb not null default '[]'::jsonb,  -- [{source, score, url, checked_on}] kept separate
  notes            text,
  memory           text,
  label_media_id   uuid references public.media (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (id, user_id)
);

create table public.wine_tastings (
  id              uuid primary key default gen_random_uuid(),
  wine_id         uuid not null,
  user_id         uuid not null default auth.uid(),
  tasted_on       date,
  place           text,
  restaurant_id   uuid,
  dish            text,
  recipe_id       uuid,
  tasting_notes   text,
  personal_rating numeric(3,1),
  memory          text,
  created_at      timestamptz not null default now(),
  foreign key (wine_id, user_id) references public.wines (id, user_id) on delete cascade,
  foreign key (restaurant_id, user_id) references public.restaurants (id, user_id) on delete set null (restaurant_id),
  foreign key (recipe_id, user_id) references public.recipes (id, user_id) on delete set null (recipe_id)
);

create table public.recipe_wines (
  recipe_id uuid not null,
  wine_id   uuid not null,
  user_id   uuid not null default auth.uid(),
  note      text,
  primary key (recipe_id, wine_id),
  foreign key (recipe_id, user_id) references public.recipes (id, user_id) on delete cascade,
  foreign key (wine_id, user_id) references public.wines (id, user_id) on delete cascade
);

-- ---------- Freezer / pantry stock ------------------------------------------
create table public.stock_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null,
  recipe_id   uuid,
  quantity    numeric(10,3) check (quantity >= 0),
  unit        text,
  portions    smallint check (portions >= 0),
  location    text not null default 'Tiefkühler',
  frozen_on   date,
  use_by      date,
  vacuum      boolean not null default false,
  notes       text,
  consumed_at timestamptz,
  created_at  timestamptz not null default now(),
  foreign key (recipe_id, user_id) references public.recipes (id, user_id) on delete set null (recipe_id)
);

-- ---------- Shopping list ----------------------------------------------------
create table public.shopping_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null,
  quantity    numeric(12,3),
  unit        text,
  note        text,
  sources     jsonb not null default '[]'::jsonb,  -- [{recipeId, title, servings}]
  checked     boolean not null default false,
  position    integer not null default 0,
  created_at  timestamptz not null default now()
);

create trigger wines_updated before update on public.wines for each row execute function public.set_updated_at();

alter type public.entity_type add value if not exists 'wine';

-- ---------- RLS: same owner/approval/admin-read rules -----------------------
do $$
declare t text;
begin
  foreach t in array array['wines', 'wine_tastings', 'recipe_wines', 'stock_items', 'shopping_items']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (user_id = (select auth.uid()) and (select public.is_approved()))
         with check (user_id = (select auth.uid()) and (select public.is_approved()))',
      t || '_owner', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select public.is_admin()))',
      t || '_admin_read', t);
  end loop;
end $$;
