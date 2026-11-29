-- Marks records created by «Beispieldaten laden» so they can be removed in one step.
alter table public.recipes          add column is_sample boolean not null default false;
alter table public.cooking_sessions add column is_sample boolean not null default false;
alter table public.restaurants      add column is_sample boolean not null default false;
alter table public.restaurant_visits add column is_sample boolean not null default false;
alter table public.inspirations     add column is_sample boolean not null default false;
alter table public.entity_links     add column is_sample boolean not null default false;
alter table public.menus            add column is_sample boolean not null default false;

-- Store the visit-course link for recipe → visit chains and the recipe cover.
alter table public.recipes add column cover_media_id uuid references public.media (id) on delete set null;
