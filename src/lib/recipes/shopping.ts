/**
 * Consolidates ingredients from several recipes for the shopping list.
 * Identical names with compatible units are summed (g+kg, ml+l);
 * incompatible units stay separate. Optional items are skipped.
 */
import type { Recipe } from "@/lib/data/types";
import { formatAmount, roundFor, scaleFactor, scaleIngredient } from "./scale";

const BASE: Record<string, { base: string; factor: number }> = {
  g: { base: "g", factor: 1 },
  kg: { base: "g", factor: 1000 },
  ml: { base: "ml", factor: 1 },
  l: { base: "ml", factor: 1000 },
};

export function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export interface ShoppingLine {
  key: string;
  name: string;
  quantity?: number;
  unit?: string;
  sources: { recipeId: string; title: string; servings: number }[];
}

export function currentVersion(recipe: Recipe) {
  return recipe.versions.find((v) => v.id === recipe.currentVersionId) ?? recipe.versions[recipe.versions.length - 1];
}

export function consolidate(selection: { recipe: Recipe; servings: number }[]): ShoppingLine[] {
  const map = new Map<string, ShoppingLine>();
  for (const { recipe, servings } of selection) {
    const v = currentVersion(recipe);
    if (!v) continue;
    const factor = scaleFactor(v.servings, servings);
    for (const c of v.components) {
      for (const ing of c.ingredients) {
        if (ing.isOptional) continue;
        const s = scaleIngredient(ing, factor);
        // Ranges: plan with the upper bound so nothing is missing.
        const q = s.quantityMax ?? s.quantity;
        const unitInfo = ing.unit ? BASE[ing.unit.toLowerCase()] : undefined;
        const unit = unitInfo?.base ?? ing.unit;
        const qty = q === undefined ? undefined : unitInfo ? q * unitInfo.factor : q;
        const key = `${normalizeName(ing.name)}|${q === undefined ? "-" : (unit ?? "")}`;
        const src = { recipeId: recipe.id, title: recipe.title, servings };
        const line = map.get(key);
        if (line) {
          if (qty !== undefined) line.quantity = (line.quantity ?? 0) + qty;
          if (!line.sources.some((x) => x.recipeId === recipe.id)) line.sources.push(src);
        } else {
          map.set(key, { key, name: ing.name, quantity: qty, unit: q === undefined ? undefined : unit, sources: [src] });
        }
      }
    }
  }
  // Present large metric sums in kg / l.
  return [...map.values()].map((l) => {
    if (l.quantity !== undefined && l.unit === "g" && l.quantity >= 1000) return { ...l, quantity: roundFor(l.quantity / 1000, "kg"), unit: "kg" };
    if (l.quantity !== undefined && l.unit === "ml" && l.quantity >= 1000) return { ...l, quantity: roundFor(l.quantity / 1000, "l"), unit: "l" };
    if (l.quantity !== undefined) return { ...l, quantity: roundFor(l.quantity, l.unit) };
    return l;
  });
}

export function lineText(l: { quantity?: number; unit?: string; name: string }): string {
  if (l.quantity === undefined || l.quantity === null) return l.name;
  return `${formatAmount(l.quantity, l.unit)}${l.unit ? ` ${l.unit}` : ""} ${l.name}`;
}
