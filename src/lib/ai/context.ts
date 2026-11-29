"use client";

/**
 * What HEDONIST KI knows on each page: the open recipe / wine / cooking step
 * (registered by the page) plus a compact text of the user's library.
 */
import { useEffect, useSyncExternalStore } from "react";
import type { ImproveResult } from "@/lib/ai/schemas";
import type { StockItem, Wine } from "@/lib/data/lists";
import type { HedonistDB, Ingredient, Recipe, RecipeVersion } from "@/lib/data/types";
import { formatAmount } from "@/lib/recipes/scale";
import { currentVersion } from "@/lib/recipes/shopping";
import { newId } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Page context store
// ---------------------------------------------------------------------------

export interface KiContext {
  /** Shown in the panel, e.g. «Rezept: Kalbsbries» */
  label: string;
  text: string;
  cooking?: boolean;
  /** Quick questions for this page. */
  prompts?: string[];
}

let current: KiContext | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function useKiContext() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => current,
    () => null,
  );
}

/** Pages call this to tell HEDONIST KI what is open. */
export function useProvideKiContext(ctx: KiContext | null) {
  const key = ctx ? JSON.stringify(ctx) : "";
  useEffect(() => {
    current = key ? (JSON.parse(key) as KiContext) : null;
    emit();
    return () => {
      current = null;
      emit();
    };
  }, [key]);
}

// Open the assistant from anywhere (e.g. «Sous-Chef fragen» in the cooking mode).
type OpenRequest = { question?: string };
const openListeners = new Set<(r: OpenRequest) => void>();
export const onOpenKi = (fn: (r: OpenRequest) => void) => {
  openListeners.add(fn);
  return () => {
    openListeners.delete(fn);
  };
};
export const openKi = (r: OpenRequest = {}) => openListeners.forEach((l) => l(r));

// ---------------------------------------------------------------------------
// Text serialisation
// ---------------------------------------------------------------------------

function ingredientText(i: Ingredient, factor = 1) {
  const q = i.quantity != null ? formatAmount(i.quantity * factor, i.unit) + (i.quantityMax != null ? `–${formatAmount(i.quantityMax * factor, i.unit)}` : "") : "";
  return [q, i.unit, i.name].filter(Boolean).join(" ") + (i.preparation ? `, ${i.preparation}` : "") + (i.isOptional ? " (optional)" : "");
}

export function recipeToText(recipe: Recipe, version: RecipeVersion = currentVersion(recipe)!, servings = version.servings) {
  const factor = servings / (version.servings || 1);
  const unit = recipe.servingsUnit === "pieces" ? (recipe.servingsLabel ?? "Stück") : "Personen";
  const lines = [
    `Titel: ${recipe.title}${recipe.originalTitle ? ` (${recipe.originalTitle})` : ""}`,
    recipe.category && `Kategorie: ${recipe.category}${recipe.cuisine ? ` · ${recipe.cuisine}` : ""}`,
    recipe.description && `Beschreibung: ${recipe.description}`,
    `Menge: ${servings} ${unit}${factor !== 1 ? ` (Rezept ist für ${version.servings} geschrieben, Mengen umgerechnet)` : ""}`,
    version.totalTimeText && `Zeit: ${version.totalTimeText}`,
    recipe.isReconstruction && `Rekonstruktion${recipe.restaurantName ? ` nach ${recipe.restaurantName}` : ""}`,
  ];
  for (const c of version.components) {
    lines.push(`\n## ${c.name}`, "Zutaten:", ...c.ingredients.map((i) => `- ${ingredientText(i, factor)}`));
    if (c.steps.length) lines.push("Schritte:", ...c.steps.map((s, n) => `${n + 1}. ${s.title}${s.description ? ` – ${s.description}` : ""}${s.temperatureC ? ` (${s.temperatureC} °C)` : ""}${s.chefNote ? ` [Hinweis: ${s.chefNote}]` : ""}`));
  }
  if (version.plating) lines.push(`\nAnrichten: ${version.plating}`);
  if (version.tips) lines.push(`Tipps: ${version.tips}`);
  if (version.winePairing) lines.push(`Wein: ${version.winePairing}`);
  if (version.makeAhead) lines.push(`Vorbereiten: ${version.makeAhead}`);
  if (recipe.personalNotes) lines.push(`Eigene Notizen: ${recipe.personalNotes}`);
  return lines.filter(Boolean).join("\n");
}

export function wineToText(w: Wine) {
  return [
    `Wein: ${[w.producer, w.name, w.vintage].filter(Boolean).join(" ")}`,
    [w.country, w.region, w.appellation].filter(Boolean).join(" · "),
    w.grapes.length ? `Rebsorten: ${w.grapes.join(", ")}` : "",
    `Status: ${STATUS[w.status]}${w.bottles ? `, ${w.bottles} Flaschen` : ""}`,
    w.drink_from || w.drink_until ? `Trinkfenster: ${w.drink_from ?? "?"}–${w.drink_until ?? "?"}` : "",
    w.external_ratings.length ? `Bewertungen: ${w.external_ratings.map((r) => `${r.source} ${r.score}`).join("; ")}` : "",
    w.research?.description ? `Beschreibung: ${w.research.description}` : "",
    w.notes ? `Notizen: ${w.notes}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

const STATUS: Record<Wine["status"], string> = { cellar: "im Keller", wishlist: "Wunschliste", drunk: "getrunken" };

/** Compact library: recipes (with ids), wines, stock. */
export function buildLibrary(db: HedonistDB, wines: Wine[], stock: StockItem[]) {
  const recipes = db.recipes
    .filter((r) => !r.archivedAt)
    .map((r) => {
      const cooked = db.cookingSessions?.filter((s) => s.recipeId === r.id && s.status === "finished").map((s) => s.finishedAt ?? s.startedAt).sort().at(-1);
      const extra = [r.isFavorite && "Favorit", r.personalRating && `${r.personalRating}★`, cooked && `zuletzt gekocht ${String(cooked).slice(0, 10)}`].filter(Boolean).join(", ");
      return `- [${r.id}] ${r.title} (${r.category ?? "ohne Kategorie"}${extra ? `; ${extra}` : ""})`;
    });
  const w = wines
    .filter((x) => x.status !== "drunk")
    .map((x) => `- [${x.id}] ${[x.producer, x.name, x.vintage].filter(Boolean).join(" ")} – ${STATUS[x.status]}${x.bottles ? ` (${x.bottles} Fl.)` : ""}`);
  const s = stock
    .filter((x) => !x.consumed_at)
    .map((x) => `- ${x.name}${x.portions ? ` (${x.portions} Portionen)` : ""}${x.use_by ? `, haltbar bis ${x.use_by}` : ""}`);
  return [`Rezepte (${recipes.length}):`, ...recipes, `\nWeine (Keller & Wunschliste):`, ...(w.length ? w : ["(keine)"]), `\nVorrat/Tiefkühler:`, ...(s.length ? s : ["(nichts erfasst)"])].join("\n");
}

// ---------------------------------------------------------------------------
// Improvement → new version
// ---------------------------------------------------------------------------

export function improvementToVersion(recipe: Recipe, base: RecipeVersion, r: ImproveResult): RecipeVersion {
  const kinds = new Map(base.components.map((c) => [c.name.toLowerCase(), c.kind]));
  return {
    id: newId(),
    versionNumber: Math.max(...recipe.versions.map((v) => v.versionNumber)) + 1,
    origin: "ai_proposal",
    state: "active",
    parentVersionId: base.id,
    changeSummary: `Verbessert: ${r.summary}`,
    servings: Math.max(1, r.revised.servings || base.servings),
    totalTimeText: r.revised.time_text || base.totalTimeText,
    plating: r.revised.plating || base.plating,
    tips: [r.revised.tips || base.tips, r.suggestions.length ? `Änderungen dieser Fassung:\n${r.suggestions.map((s) => `- ${s.area}: ${s.text}`).join("\n")}` : ""].filter(Boolean).join("\n\n") || undefined,
    winePairing: r.revised.wine_pairing || base.winePairing,
    makeAhead: base.makeAhead,
    storage: base.storage,
    freezing: base.freezing,
    stockBatch: base.stockBatch,
    createdAt: new Date().toISOString(),
    components: r.revised.components.map((c, i) => ({
      id: newId(),
      name: c.name,
      kind: kinds.get(c.name.toLowerCase()) ?? (i === 0 ? "main" : "other"),
      ingredients: c.ingredients.map((x) => ({
        id: newId(),
        name: x.name,
        quantity: x.quantity ?? undefined,
        quantityMax: x.quantity_max ?? undefined,
        unit: x.unit || undefined,
        preparation: x.preparation ?? undefined,
        isOptional: x.optional || undefined,
        scalable: x.quantity !== null && x.unit !== "Prise",
        alternatives: [],
      })),
      steps: c.steps.map((s) => ({
        id: newId(),
        title: s.title,
        durationMinutes: s.duration_minutes ?? undefined,
        timerSeconds: s.duration_minutes ? s.duration_minutes * 60 : undefined,
        temperatureC: s.temperature_c ?? undefined,
        chefNote: s.chef_note ?? undefined,
        equipment: [],
        dependsOn: [],
        ingredients: [],
      })),
    })),
  };
}
