"use client";

import { Heart, LayoutGrid, List, Plus, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyHint, PageHeader } from "@/components/ui/section";
import { useDB, useMedia, useStoreState } from "@/lib/data/hooks";
import type { RecipeStatus } from "@/lib/data/types";
import { RECIPE_STATUS } from "@/lib/labels";
import { COOKBOOK_MENU, nestedCollections } from "@/lib/modules";
import { matchesSearch, recipeCategories, type SortKey, sortRecipes } from "@/lib/recipes/query";
import { currentVersion } from "@/lib/recipes/shopping";
import { cn } from "@/lib/utils";
import { RecipeCard, servingsText } from "./recipe-card";
import { coverFor, RecipePhoto } from "./recipe-photo";

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "shrink-0 rounded-full border px-3.5 py-1.5 text-[13px] transition-colors",
        active ? "border-foreground bg-inverse text-on-inverse" : "border-line-strong text-muted hover:border-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

export function RecipeList() {
  const db = useDB();
  const media = useMedia();
  const { phase } = useStoreState();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const q = params.get("q") ?? "";
  const cat = params.get("cat");
  const coll = params.get("coll");
  const fav = params.get("fav") === "1";
  const status = params.get("status") as RecipeStatus | null;
  const cuisine = params.get("cuisine");
  const sort = (params.get("sort") as SortKey) ?? "title";
  const view = params.get("view") === "list" ? "list" : "grid";

  function set(patch: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  }

  const active = useMemo(() => db.recipes.filter((r) => !r.archivedAt), [db.recipes]);
  const menu = useMemo(
    () =>
      COOKBOOK_MENU.map((e) => {
        const q = new URLSearchParams(e.query);
        return { ...e, cat: q.get("cat"), coll: q.get("coll") };
      }).filter((e) => e.always || active.some((r) => (e.coll ? r.collections.includes(e.coll) : recipeCategories(r).includes(e.cat!)))),
    [active],
  );
  const cuisines = useMemo(() => [...new Set(active.map((r) => r.cuisine).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "de-CH")), [active]);

  // Collections nested in this category are shown once, as a collection card.
  const nested = coll ? [] : nestedCollections(cat);
  const filtered = sortRecipes(
    active.filter(
      (r) =>
        matchesSearch(r, q) &&
        (!cat || recipeCategories(r).includes(cat)) &&
        (!coll || r.collections.includes(coll)) &&
        (!fav || r.isFavorite) &&
        (!status || r.status === status) &&
        (!cuisine || r.cuisine === cuisine) &&
        !r.collections.some((c) => nested.includes(c)),
    ),
    sort,
  );
  const collectionCards = nested
    .map((c) => ({ name: c, recipes: active.filter((r) => r.collections.includes(c) && matchesSearch(r, q) && (!fav || r.isFavorite) && (!status || r.status === status)) }))
    .filter((c) => c.recipes.length > 0);
  const anyFilter = q || cat || coll || fav || status || cuisine;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Kochbuch"
        title={fav ? "Favoriten" : coll ?? cat ?? "Alle Rezepte"}
        intro={phase === "ready" ? `${filtered.length + collectionCards.reduce((n, c) => n + c.recipes.length, 0)} von ${active.length} Rezepten${collectionCards.length ? ` (davon ${collectionCards.map((c) => `${c.recipes.length} in «${c.name}»`).join(", ")})` : ""}` : undefined}
        actions={
          <ButtonLink href="/recipes/edit">
            <Plus /> Neues Rezept
          </ButtonLink>
        }
      />

      <div className="sticky top-14 z-20 -mx-5 mb-8 flex flex-col gap-4 border-b border-line bg-background/95 px-5 pb-4 pt-2 backdrop-blur md:-mx-10 md:px-10 lg:top-0 lg:-mx-14 lg:px-14 xl:-mx-20 xl:px-20">
        <div className="flex gap-2">
          <label className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" strokeWidth={1.6} />
            <input
              type="search"
              value={q}
              onChange={(e) => set({ q: e.target.value })}
              placeholder="Name, Zutat, Kategorie, Herkunft …"
              className="h-11 w-full rounded-md border border-line-strong bg-surface pl-10 pr-3 text-[15px] placeholder:text-muted/70 focus-visible:border-foreground focus-visible:outline-none"
              aria-label="Rezepte durchsuchen"
            />
          </label>
          <select
            value={sort}
            onChange={(e) => set({ sort: e.target.value === "title" ? null : e.target.value })}
            className="h-11 rounded-md border border-line-strong bg-surface px-2.5 text-[13.5px]"
            aria-label="Sortierung"
          >
            <option value="title">A–Z</option>
            <option value="updated">Zuletzt geändert</option>
            <option value="rating">Bewertung</option>
          </select>
          <div className="hidden rounded-md border border-line-strong p-0.5 sm:flex">
            <button type="button" aria-label="Kartenansicht" aria-pressed={view === "grid"} onClick={() => set({ view: null })} className={cn("rounded-[6px] px-2.5", view === "grid" && "bg-sunken")}>
              <LayoutGrid className="size-4" strokeWidth={1.6} />
            </button>
            <button type="button" aria-label="Listenansicht" aria-pressed={view === "list"} onClick={() => set({ view: "list" })} className={cn("rounded-[6px] px-2.5", view === "list" && "bg-sunken")}>
              <List className="size-4" strokeWidth={1.6} />
            </button>
          </div>
        </div>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
          <Chip active={!cat && !coll && !fav} onClick={() => set({ cat: null, coll: null, fav: null })}>
            Alle
          </Chip>
          {menu.map((e) =>
            e.coll ? (
              <Chip key={e.label} active={coll === e.coll} onClick={() => set({ coll: coll === e.coll ? null : e.coll, cat: null, fav: null })}>
                {e.label}
              </Chip>
            ) : (
              <Chip key={e.label} active={cat === e.cat} onClick={() => set({ cat: cat === e.cat ? null : e.cat, coll: null, fav: null })}>
                {e.label}
              </Chip>
            ),
          )}
          <Chip active={fav} onClick={() => set({ fav: fav ? null : "1", cat: null, coll: null })}>
            <Heart className="mr-1 inline size-3.5 -translate-y-px" strokeWidth={1.8} /> Favoriten
          </Chip>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <select value={status ?? ""} onChange={(e) => set({ status: e.target.value || null })} className="h-9 rounded-md border border-line bg-surface px-2" aria-label="Status">
            <option value="">Jeder Status</option>
            {(Object.keys(RECIPE_STATUS) as RecipeStatus[]).map((s) => (
              <option key={s} value={s}>
                {RECIPE_STATUS[s]}
              </option>
            ))}
          </select>
          <select value={cuisine ?? ""} onChange={(e) => set({ cuisine: e.target.value || null })} className="h-9 max-w-[220px] rounded-md border border-line bg-surface px-2" aria-label="Küche / Herkunft">
            <option value="">Jede Küche</option>
            {cuisines.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          {anyFilter && (
            <button type="button" onClick={() => router.replace(pathname)} className="inline-flex items-center gap-1 text-accent-ink hover:underline">
              <X className="size-3.5" /> Filter zurücksetzen
            </button>
          )}
        </div>
      </div>

      {phase !== "ready" && active.length === 0 ? (
        <p className="eyebrow animate-pulse">Rezepte werden geladen …</p>
      ) : filtered.length === 0 && collectionCards.length === 0 ? (
        <EmptyHint action={<ButtonLink href="/recipes/edit" variant="outline">Neues Rezept erfassen</ButtonLink>}>
          {active.length ? "Keine Rezepte für diese Auswahl." : "Noch keine Rezepte im Kochbuch."}
        </EmptyHint>
      ) : view === "grid" ? (
        <div className="grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 xl:grid-cols-3">
          {collectionCards.map((c) => (
            <Link key={c.name} href={`/recipes?coll=${encodeURIComponent(c.name)}`} className="group flex flex-col">
              <div className="relative overflow-hidden rounded-md">
                <RecipePhoto
                  item={c.recipes.map((r) => coverFor(media, r.id)).find(Boolean)}
                  alt={c.name}
                  className="aspect-[4/3] transition-transform duration-500 group-hover:scale-[1.02]"
                />
                <span className="absolute bottom-3 left-3 rounded-full bg-background/90 px-3 py-1 text-[12px] font-medium backdrop-blur">
                  {c.recipes.length} Rezepte
                </span>
              </div>
              <p className="eyebrow mt-3">Kollektion · {c.recipes.length} Rezepte</p>
              <h3 className="display mt-1.5 text-[1.4rem] leading-tight group-hover:underline group-hover:decoration-line-strong group-hover:underline-offset-4">{c.name}</h3>
            </Link>
          ))}
          {filtered.map((r) => (
            <RecipeCard key={r.id} recipe={r} media={media} />
          ))}
        </div>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {collectionCards.map((c) => (
            <li key={c.name}>
              <Link href={`/recipes?coll=${encodeURIComponent(c.name)}`} className="flex items-center gap-4 py-3.5 hover:bg-sunken/60">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15.5px]">{c.name}</p>
                  <p className="text-[12.5px] text-muted">Kollektion · {c.recipes.length} Rezepte</p>
                </div>
              </Link>
            </li>
          ))}
          {filtered.map((r) => {
            const v = currentVersion(r);
            return (
              <li key={r.id}>
                <Link href={`/recipes/${r.id}`} className="flex items-center gap-4 py-3.5 hover:bg-sunken/60">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15.5px]">{r.title}</p>
                    <p className="truncate text-[12.5px] text-muted">
                      {[r.subcategory ?? r.category, r.cuisine, v ? servingsText(r, v.servings) : null, v?.totalTimeText].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  {r.isFavorite && <Heart className="size-4 fill-gold text-gold" />}
                  {r.isReconstruction && <Badge tone="gold">Rekonstruktion</Badge>}
                  <Badge tone={r.status === "final" ? "accent" : "outline"}>{RECIPE_STATUS[r.status]}</Badge>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
