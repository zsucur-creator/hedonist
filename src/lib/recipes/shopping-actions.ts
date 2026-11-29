"use client";

import type { Recipe } from "@/lib/data/types";
import { ensureLoaded, shopping } from "@/lib/data/lists";
import { roundFor } from "./scale";
import { consolidate, normalizeName } from "./shopping";

const TO_BASE: Record<string, [string, number]> = { g: ["g", 1], kg: ["g", 1000], ml: ["ml", 1], l: ["ml", 1000] };
const toBase = (q: number, unit: string | null | undefined): [number, string | null] => {
  const b = unit ? TO_BASE[unit.toLowerCase()] : undefined;
  return b ? [q * b[1], b[0]] : [q, unit ?? null];
};
const fromBase = (q: number, unit: string | null): [number, string | null] => {
  if (unit === "g" && q >= 1000) return [roundFor(q / 1000, "kg"), "kg"];
  if (unit === "ml" && q >= 1000) return [roundFor(q / 1000, "l"), "l"];
  return [roundFor(q, unit ?? undefined), unit];
};

/** Adds recipes (at chosen servings) to the shopping list and merges with open items. */
export async function addToShopping(selection: { recipe: Recipe; servings: number }[], userId: string) {
  await ensureLoaded(shopping, userId);
  const lines = consolidate(selection);
  const inserts = [];
  for (const line of lines) {
    const [lq, lu] = line.quantity === undefined ? [undefined, null] : toBase(line.quantity, line.unit);
    const existing = shopping.items.find((i) => {
      if (i.checked || normalizeName(i.name) !== normalizeName(line.name)) return false;
      if (lq === undefined) return i.quantity === null;
      return i.quantity !== null && toBase(i.quantity, i.unit)[1] === lu;
    });
    if (existing) {
      const sources = [...existing.sources, ...line.sources.filter((s) => !existing.sources.some((x) => x.recipeId === s.recipeId))];
      if (lq !== undefined && existing.quantity !== null) {
        const [eq] = toBase(existing.quantity, existing.unit);
        const [q, u] = fromBase(eq + lq, lu);
        await shopping.update(existing.id, { quantity: q, unit: u, sources });
      } else await shopping.update(existing.id, { sources });
    } else {
      inserts.push({
        name: line.name,
        quantity: line.quantity ?? null,
        unit: line.quantity === undefined ? null : (line.unit ?? null),
        sources: line.sources,
        position: shopping.items.length + inserts.length,
      });
    }
  }
  if (inserts.length) await shopping.insert(inserts);
  return lines.length;
}
