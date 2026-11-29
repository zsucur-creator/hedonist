import { Heart } from "lucide-react";
import Link from "next/link";
import { coverFor, RecipePhoto } from "@/components/recipes/recipe-photo";
import type { MediaItem } from "@/lib/data/remote";
import { Badge, SampleBadge } from "@/components/ui/badge";
import type { Recipe } from "@/lib/data/types";
import { formatDuration, formatRelativeDay } from "@/lib/format";
import { RECIPE_STATUS } from "@/lib/labels";
import { cn } from "@/lib/utils";

function totalMinutes(r: Recipe) {
  const v = r.versions.find((x) => x.id === r.currentVersionId) ?? r.versions[0];
  if (!v) return 0;
  return (v.prepMinutes ?? 0) + (v.cookMinutes ?? 0) + (v.restMinutes ?? 0);
}

/** Typographic placeholder until real photography exists (Supabase Storage, Phase 2). */
function PlatePlaceholder({ label, className }: { label?: string; className?: string }) {
  return (
    <div className={cn("relative flex items-center justify-center overflow-hidden bg-sunken", className)} aria-hidden>
      <div className="aspect-square w-[46%] rounded-full border border-line-strong" />
      <div className="absolute aspect-square w-[30%] rounded-full border border-line" />
      {label && <span className="eyebrow absolute bottom-3 left-4">{label}</span>}
    </div>
  );
}

export function RecipeCard({ recipe, media = [] }: { recipe: Recipe; media?: MediaItem[] }) {
  const mins = totalMinutes(recipe);
  return (
    <Link href={`/recipes/${recipe.id}`} className="group flex flex-col">
      {coverFor(media, recipe.id) ? (
        <RecipePhoto item={coverFor(media, recipe.id)} alt={recipe.title} className="aspect-[16/7] rounded-md sm:aspect-[4/3]" />
      ) : (
        <PlatePlaceholder label={recipe.category} className="aspect-[16/7] rounded-md sm:aspect-[4/3]" />
      )}
      <div className="mt-3 flex items-center gap-2">
        <Badge tone={recipe.status === "final" ? "accent" : "neutral"}>{RECIPE_STATUS[recipe.status]}</Badge>
        {recipe.sample && <SampleBadge />}
        {recipe.isFavorite && <Heart className="ml-auto size-3.5 fill-gold text-gold" aria-label="Favorit" />}
      </div>
      <h3 className="display mt-2 text-[1.35rem] leading-tight">{recipe.title}</h3>
      <p className="mt-1.5 text-[12.5px] text-muted tabular">
        {[recipe.cuisine, mins ? formatDuration(mins) : null, `bearbeitet ${formatRelativeDay(recipe.updatedAt)}`]
          .filter(Boolean)
          .join(" · ")}
      </p>
    </Link>
  );
}

export function RecipeRow({ recipe }: { recipe: Recipe }) {
  return (
    <li>
      <Link href={`/recipes/${recipe.id}`} className="flex items-center gap-4 py-3 hover:bg-sunken/50">
      <span
        className={cn(
          "size-2 shrink-0 rounded-full",
          recipe.status === "development" ? "bg-gold" : "border border-line-strong",
        )}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px]">{recipe.title}</p>
        {recipe.description && <p className="truncate text-[12.5px] text-muted">{recipe.description}</p>}
      </div>
      {recipe.sample && <SampleBadge />}
      <Badge tone="outline">{RECIPE_STATUS[recipe.status]}</Badge>
      </Link>
    </li>
  );
}
