/** Search, category matching and sorting for the cookbook. */
import type { Recipe } from "@/lib/data/types";
import { CATEGORIES } from "@/lib/modules";
import { currentVersion } from "./shopping";

const SUB_TO_CATEGORY: Record<string, string> = {
  pasta: "Pasta & Risotto",
  risotto: "Pasta & Risotto",
  bruschetta: "Bruschetta & Tapas",
  tapas: "Bruschetta & Tapas",
  apéro: "Apéro",
  sauce: "Saucen & Vorratssaucen",
  vorratssauce: "Saucen & Vorratssaucen",
  fleisch: "Fleisch",
  fisch: "Fisch & Meeresfrüchte",
  meeresfrüchte: "Fisch & Meeresfrüchte",
  beilage: "Beilagen",
  dessert: "Desserts",
  getränk: "Getränke",
};

/** A recipe belongs to a navigation category via category, subcategory or tag. */
export function recipeCategories(r: Recipe): string[] {
  const out = new Set<string>();
  if (r.category) out.add(r.category);
  for (const x of [r.subcategory, ...r.tags]) {
    if (!x) continue;
    // A tag that is itself a category name («Fleisch», «Fisch & Meeresfrüchte»).
    if ((CATEGORIES as readonly string[]).includes(x)) out.add(x);
    const mapped = SUB_TO_CATEGORY[x.toLowerCase()];
    if (mapped) out.add(mapped);
  }
  if (currentVersion(r)?.stockBatch) out.add("Saucen & Vorratssaucen");
  return [...out];
}

function fold(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

/** Full-text search across title, original title, ingredients, category, cuisine, collection, place. */
export function matchesSearch(r: Recipe, q: string): boolean {
  const terms = fold(q).split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const v = currentVersion(r);
  const hay = fold(
    [
      r.title,
      r.originalTitle,
      r.category,
      r.subcategory,
      r.cuisine,
      r.restaurantName,
      r.place,
      ...r.collections,
      ...r.tags,
      ...(v?.components.flatMap((c) => c.ingredients.map((i) => i.name)) ?? []),
    ]
      .filter(Boolean)
      .join(" · "),
  );
  return terms.every((t) => hay.includes(t));
}

export type SortKey = "title" | "updated" | "rating";

export function sortRecipes(list: Recipe[], key: SortKey): Recipe[] {
  const copy = [...list];
  if (key === "title") copy.sort((a, b) => a.title.localeCompare(b.title, "de-CH"));
  if (key === "updated") copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  if (key === "rating") copy.sort((a, b) => (b.personalRating ?? -1) - (a.personalRating ?? -1) || a.title.localeCompare(b.title, "de-CH"));
  return copy;
}

/** Durations mentioned in a step («20–25 Minuten», «45–60 Sekunden», «4 Stunden») for timers. */
export function extractDurations(text: string): { label: string; seconds: number }[] {
  const out: { label: string; seconds: number }[] = [];
  const re = /(\d+½|\d+(?:[.,]\d+)?|½)(?:\s*[–-]\s*(\d+(?:[.,]\d+)?|\d+½))?\s*(Sekunden|Minuten|Stunden|Std\.|Min\.)/g;
  for (const m of text.matchAll(re)) {
    const a = parseFloat(m[1].replace(/^½$/, "0.5").replace("½", ".5").replace(",", "."));
    const unit = m[3].startsWith("Sek") ? 1 : m[3].startsWith("Min") ? 60 : 3600;
    // Lower bound: the cook checks doneness before the maximum.
    out.push({ label: m[0], seconds: Math.round(a * unit) });
  }
  return out;
}
