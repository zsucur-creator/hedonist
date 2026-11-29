/** Shared result schemas for HEDONIST KI (used on server and client). */
import { z } from "zod/v4";

export const RECIPE_CATEGORIES = ["Vorspeisen", "Suppen", "Salate", "Pasta", "Fleisch", "Fisch & Meeresfrüchte", "Beilagen", "Desserts", "Getränke", "Vorratssaucen"] as const;

export const RecipeDraftSchema = z.object({
  is_food: z.boolean().describe("false, wenn auf dem Foto kein Gericht zu erkennen ist"),
  title: z.string(),
  original_title: z.string().nullable(),
  category: z.enum(RECIPE_CATEGORIES),
  cuisine: z.string().nullable(),
  description: z.string(),
  servings: z.number().int(),
  time_text: z.string(),
  difficulty: z.number().int().describe("1 (einfach) bis 5 (anspruchsvoll)"),
  components: z.array(
    z.object({
      name: z.string(),
      ingredients: z.array(
        z.object({
          quantity: z.number().nullable(),
          quantity_max: z.number().nullable(),
          unit: z.string().nullable().describe("g, kg, ml, l, EL, TL, Stk, Zehe, Zweig, Bund, Prise oder null"),
          name: z.string(),
          preparation: z.string().nullable(),
          optional: z.boolean(),
        }),
      ),
      steps: z.array(z.string()),
    }),
  ),
  plating: z.string(),
  tips: z.string(),
  wine_pairing: z.string(),
  uncertainties: z.string().describe("Was auf dem Foto nicht sicher erkennbar ist"),
});
export type RecipeDraft = z.infer<typeof RecipeDraftSchema>;

export const WineDraftSchema = z.object({
  is_wine: z.boolean(),
  producer: z.string().nullable(),
  name: z.string(),
  vintage: z.number().int().nullable(),
  country: z.string().nullable(),
  region: z.string().nullable(),
  appellation: z.string().nullable(),
  grapes: z.array(z.string()),
  style: z.string().nullable(),
  description: z.string().describe("Beschreibung des Weins aus den Quellen, Deutsch (Schweiz)"),
  drink_from: z.number().int().nullable(),
  drink_until: z.number().int().nullable(),
  external_ratings: z.array(z.object({ source: z.string(), score: z.string(), vintage: z.number().int().nullable(), url: z.string() })),
  prices: z.array(z.object({ amount: z.number(), currency: z.string(), seller: z.string(), url: z.string(), note: z.string().nullable() })),
  food_pairing: z.string().nullable(),
  uncertainties: z.string(),
});
export type WineDraft = z.infer<typeof WineDraftSchema>;

export interface WineResearchResult {
  draft: WineDraft;
  sources: { title: string; url: string }[];
  researchedAt: string;
  costChf: number;
}

/** What HEDONIST KI recognised on a photo. */
export type PhotoKind = "dish" | "wine" | "recipe_text" | "other";

export type PhotoResult =
  | { kind: "dish" | "recipe_text"; label: string; draft: RecipeDraft; costChf: number }
  | ({ kind: "wine"; label: string } & WineResearchResult)
  | { kind: "unclear"; label: string; guess: PhotoKind; costChf: number };

// ---------------------------------------------------------------------------
// Improve a recipe (proposal → new version) and daily suggestion
// ---------------------------------------------------------------------------

const DraftIngredient = z.object({
  quantity: z.number().nullable(),
  quantity_max: z.number().nullable(),
  unit: z.string().nullable().describe("g, kg, ml, dl, l, EL, TL, Stk, Zehe, Zweig, Bund, Prise oder null"),
  name: z.string(),
  preparation: z.string().nullable(),
  optional: z.boolean(),
});

export const ImproveSchema = z.object({
  summary: z.string().describe("Ein Satz: was die neue Fassung besser macht"),
  suggestions: z.array(z.object({ area: z.string().describe("z. B. Technik, Würzung, Textur, Anrichten, Wein, Ablauf"), text: z.string() })),
  revised: z.object({
    servings: z.number().int(),
    time_text: z.string(),
    components: z.array(
      z.object({
        name: z.string(),
        ingredients: z.array(DraftIngredient),
        steps: z.array(
          z.object({
            title: z.string().describe("Der Arbeitsschritt, vollständig und präzise"),
            duration_minutes: z.number().int().nullable(),
            temperature_c: z.number().int().nullable(),
            chef_note: z.string().nullable().describe("Profi-Hinweis zu diesem Schritt, falls sinnvoll"),
          }),
        ),
      }),
    ),
    plating: z.string(),
    tips: z.string(),
    wine_pairing: z.string(),
  }),
});
export type ImproveResult = z.infer<typeof ImproveSchema>;

export const SuggestSchema = z.object({
  headline: z.string().describe("Kurzer Titel, z. B. «Heute: Kalbsbries mit Morcheln»"),
  recipe_id: z.string().nullable().describe("id eines Rezepts aus dem Kochbuch oder null"),
  reason: z.string().describe("Warum gerade heute (Saison, Vorrat, Wetter, lange nicht gekocht …), 1–2 Sätze"),
  wine: z.string().describe("Passender Wein, bevorzugt aus dem Keller, 1 Satz"),
  wine_id: z.string().nullable().describe("id eines Weins aus dem Keller/der Wunschliste oder null"),
  idea: z.string().describe("Eine kurze zusätzliche Idee oder ein Hinweis (z. B. Vorrat aufbrauchen), 1 Satz"),
});
export type SuggestResult = z.infer<typeof SuggestSchema>;

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}
