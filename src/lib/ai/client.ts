"use client";

import type { PhotoKind, PhotoResult, RecipeDraft, WineDraft, WineResearchResult } from "@/lib/ai/schemas";
import type { Ingredient, Recipe, RecipeVersion } from "@/lib/data/types";
import type { Wine } from "@/lib/data/lists";
import { newId } from "@/lib/utils";

/** Downscales a photo to max 1600 px (JPEG) so uploads stay small and fast. */
export async function prepareImage(file: File): Promise<{ data: string; mediaType: "image/jpeg"; blob: Blob }> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Dieses Bildformat kann der Browser nicht lesen. Bitte ein JPEG- oder PNG-Bild verwenden.");
  }
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Bild konnte nicht verarbeitet werden."))), "image/jpeg", 0.85));
  const data = await new Promise<string>((res) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(",")[1]);
    r.readAsDataURL(blob);
  });
  return { data, mediaType: "image/jpeg", blob };
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({ error: "Keine gültige Antwort vom Server." }));
  if (!res.ok) throw new Error(json.error ?? `Fehler ${res.status}`);
  return json as T;
}

/** One photo → HEDONIST KI recognises dish, wine or written recipe. `as` forces a task. */
export const analysePhoto = (image: { data: string; mediaType: string }, hint: string, as?: Exclude<PhotoKind, "other">) =>
  post<PhotoResult>(`/api/ai/photo${as ? `?as=${as}` : ""}`, { image: image.data, mediaType: image.mediaType, hint });

// Hand-off from the dashboard camera to the HEDONIST KI page.
let pending: { file: File; hint: string } | null = null;
export const setPendingPhoto = (file: File, hint: string) => {
  pending = { file, hint };
};
export const takePendingPhoto = () => {
  const p = pending;
  pending = null;
  return p;
};

const UNITS = new Set(["g", "kg", "ml", "dl", "cl", "l", "EL", "TL", "Stk", "Zehe", "Zweig", "Bund", "Scheibe", "Filet", "Prise"]);

/**
 * Recipe draft → HEDONIST recipe (status «Entwurf»).
 * dish: reconstructed from a photo of the dish; recipe_text: transcribed from a written recipe.
 */
export function draftToRecipe(d: RecipeDraft, source: "dish" | "recipe_text" = "dish"): Recipe {
  const transcribed = source === "recipe_text";
  const now = new Date().toISOString();
  const today = now.slice(0, 10).split("-").reverse().join(".");
  const v: RecipeVersion = {
    id: newId(),
    versionNumber: 1,
    origin: "manual",
    state: "active",
    servings: Math.max(1, d.servings || 4),
    totalTimeText: d.time_text || undefined,
    plating: d.plating || undefined,
    tips: d.tips || undefined,
    winePairing: d.wine_pairing || undefined,
    changeSummary: transcribed ? "Aus Foto abgeschrieben (HEDONIST KI)" : "Aus Foto erstellt (HEDONIST KI)",
    createdAt: now,
    components: d.components.map((c, i) => ({
      id: newId(),
      name: c.name,
      kind: i === 0 ? "main" : /sauce|jus/i.test(c.name) ? "sauce" : /garnitur|garnish/i.test(c.name) ? "garnish" : /püree|puree|crème/i.test(c.name) ? "puree" : "other",
      ingredients: c.ingredients.map(
        (x): Ingredient => ({
          id: newId(),
          name: x.name,
          quantity: x.quantity ?? undefined,
          quantityMax: x.quantity_max ?? undefined,
          unit: x.unit && UNITS.has(x.unit) ? x.unit : x.unit || undefined,
          preparation: x.preparation ?? undefined,
          isOptional: x.optional || undefined,
          scalable: x.quantity !== null && x.unit !== "Prise",
          alternatives: [],
        }),
      ),
      steps: c.steps.map((t) => ({ id: newId(), title: t, equipment: [], dependsOn: [], ingredients: [] })),
    })),
  };
  return {
    id: newId(),
    title: d.title,
    originalTitle: d.original_title ?? undefined,
    description: d.description || undefined,
    category: d.category,
    cuisine: d.cuisine ?? undefined,
    difficulty: Math.min(5, Math.max(1, d.difficulty)) as Recipe["difficulty"],
    status: "development",
    isFavorite: false,
    tags: [],
    collections: [],
    servingsUnit: "persons",
    isReconstruction: !transcribed,
    reconstructionNote: transcribed
      ? undefined
      : `Aus einem Foto erstellt (HEDONIST KI). Mengen und Schritte sind ein Vorschlag.${d.uncertainties ? ` Unsicher: ${d.uncertainties}` : ""}`,
    inspirationNote: transcribed && d.uncertainties ? `Beim Abschreiben unsicher: ${d.uncertainties}` : undefined,
    sources: [transcribed ? `Aus Foto abgeschrieben mit HEDONIST KI am ${today}` : `Aus Foto erstellt mit HEDONIST KI am ${today}`],
    openFields: transcribed
      ? [
          ...(d.plating ? [] : ["Anrichten"]),
          ...(d.tips ? [] : ["Tipps & Varianten"]),
          ...(d.wine_pairing ? [] : ["Weinempfehlung"]),
          ...(d.time_text ? [] : ["Zubereitungszeit"]),
        ]
      : [],
    versions: [v],
    currentVersionId: v.id,
    createdAt: now,
    updatedAt: now,
  };
}

/** Wine draft → row for the wine world (external ratings only with their source). */
export function draftToWine(r: WineResearchResult, status: Wine["status"]): Partial<Wine> & { research: unknown } {
  const d: WineDraft = r.draft;
  const checked = r.researchedAt.slice(0, 10);
  return {
    id: newId(),
    producer: d.producer,
    name: d.name,
    vintage: d.vintage,
    country: d.country,
    region: d.region,
    appellation: d.appellation,
    grapes: d.grapes,
    style: d.style,
    status,
    drink_from: d.drink_from,
    drink_until: d.drink_until,
    external_ratings: d.external_ratings.map((x) => ({
      source: x.source,
      score: x.vintage && x.vintage !== d.vintage ? `${x.score} (Jahrgang ${x.vintage})` : x.score,
      url: x.url,
      checked_on: checked,
    })),
    currency: "CHF",
    research: {
      description: d.description,
      food_pairing: d.food_pairing,
      prices: d.prices,
      sources: r.sources,
      uncertainties: d.uncertainties,
      researched_at: r.researchedAt,
    },
  };
}
