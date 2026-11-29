"use client";

import { Heart } from "lucide-react";
import Link from "next/link";
import { Badge, SampleBadge } from "@/components/ui/badge";
import type { MediaItem } from "@/lib/data/remote";
import { store } from "@/lib/data/store";
import type { Recipe } from "@/lib/data/types";
import { RECIPE_STATUS } from "@/lib/labels";
import { currentVersion } from "@/lib/recipes/shopping";
import { cn } from "@/lib/utils";
import { coverFor, RecipePhoto } from "./recipe-photo";

export function servingsText(r: Recipe, n: number) {
  if (r.servingsUnit === "pieces") return `${n} ${r.servingsLabel ?? "Stück"}`;
  return `${n} ${n === 1 ? "Person" : "Personen"}`;
}

export function FavoriteButton({ recipe, className }: { recipe: Recipe; className?: string }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void store.patchRecipe({ ...recipe, isFavorite: !recipe.isFavorite }).catch(() => {});
      }}
      aria-pressed={recipe.isFavorite}
      aria-label={recipe.isFavorite ? "Aus Favoriten entfernen" : "Als Favorit markieren"}
      className={cn("inline-flex size-10 items-center justify-center rounded-full transition-colors", className)}
    >
      <Heart className={cn("size-[18px]", recipe.isFavorite ? "fill-gold text-gold" : "text-muted")} strokeWidth={1.6} />
    </button>
  );
}

export function RecipeCard({ recipe, media }: { recipe: Recipe; media: MediaItem[] }) {
  const v = currentVersion(recipe);
  return (
    <Link href={`/recipes/${recipe.id}`} className="group flex flex-col">
      <div className="relative overflow-hidden rounded-md">
        <RecipePhoto item={coverFor(media, recipe.id)} alt={recipe.title} className="aspect-[4/3] transition-transform duration-500 group-hover:scale-[1.02]" />
        <FavoriteButton recipe={recipe} className="absolute right-2 top-2 bg-background/85 backdrop-blur hover:bg-background" />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="eyebrow">{[recipe.subcategory ?? recipe.category, recipe.cuisine].filter(Boolean).join(" · ") || "Kategorie offen"}</span>
      </div>
      <h3 className="display mt-1.5 text-[1.4rem] leading-tight group-hover:underline group-hover:decoration-line-strong group-hover:underline-offset-4">
        {recipe.title}
      </h3>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12.5px] text-muted">
        <Badge tone={recipe.status === "final" ? "accent" : "neutral"}>{RECIPE_STATUS[recipe.status]}</Badge>
        {recipe.isReconstruction && <Badge tone="gold">Rekonstruktion</Badge>}
        {recipe.sample && <SampleBadge />}
        <span className="tabular">
          {v ? servingsText(recipe, v.servings) : ""}
          {v?.totalTimeText ? ` · ${v.totalTimeText}` : ""}
        </span>
      </div>
    </Link>
  );
}
