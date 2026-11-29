import { describe, expect, it } from "vitest";
import { draftToRecipe, draftToWine } from "./client";
import type { RecipeDraft, WineResearchResult } from "./schemas";

const recipeDraft: RecipeDraft = {
  is_food: true,
  title: "Risotto ai Funghi",
  original_title: null,
  category: "Pasta",
  cuisine: "Italienisch",
  description: "Cremiges Risotto mit Steinpilzen.",
  servings: 4,
  time_text: "ca. 40 Minuten",
  difficulty: 7,
  components: [
    {
      name: "Risotto",
      ingredients: [
        { quantity: 320, quantity_max: null, unit: "g", name: "Carnaroli", preparation: null, optional: false },
        { quantity: 1, quantity_max: null, unit: "Prise", name: "Salz", preparation: null, optional: false },
        { quantity: null, quantity_max: null, unit: null, name: "Pfeffer", preparation: null, optional: false },
      ],
      steps: ["Reis anschwitzen.", "18 Minuten rühren."],
    },
  ],
  plating: "Flach anrichten.",
  tips: "Nicht zu früh salzen.",
  wine_pairing: "Barolo",
  uncertainties: "Menge Parmesan",
};

describe("HEDONIST KI drafts", () => {
  it("turns a recipe draft into a draft recipe marked as created from a photo", () => {
    const r = draftToRecipe(recipeDraft);
    expect(r.status).toBe("development");
    expect(r.isReconstruction).toBe(true);
    expect(r.difficulty).toBe(5); // clamped
    const ings = r.versions[0].components[0].ingredients;
    expect(ings[0]).toMatchObject({ quantity: 320, unit: "g", scalable: true });
    expect(ings[1].scalable).toBe(false); // Prise
    expect(ings[2].scalable).toBe(false); // no quantity
    expect(r.versions[0].components[0].steps).toHaveLength(2);
    expect(r.sources[0]).toMatch(/HEDONIST KI/);
  });

  it("marks transcribed recipes as not reconstructed and lists missing parts as open", () => {
    const r = draftToRecipe({ ...recipeDraft, plating: "", wine_pairing: "", time_text: "" }, "recipe_text");
    expect(r.isReconstruction).toBe(false);
    expect(r.openFields).toEqual(["Anrichten", "Weinempfehlung", "Zubereitungszeit"]);
    expect(r.sources[0]).toMatch(/abgeschrieben/);
  });

  it("keeps rating sources and marks ratings for other vintages", () => {
    const res: WineResearchResult = {
      draft: {
        is_wine: true,
        producer: "Testgut",
        name: "Testwein",
        vintage: 2019,
        country: "Spanien",
        region: "Toro",
        appellation: "DO Toro",
        grapes: ["Tinta de Toro"],
        style: "Rotwein",
        description: "Dicht und dunkel.",
        drink_from: 2024,
        drink_until: 2035,
        external_ratings: [
          { source: "Wine Advocate", score: "94", vintage: 2019, url: "https://a.example/1" },
          { source: "Suckling", score: "95", vintage: 2018, url: "https://b.example/2" },
        ],
        prices: [{ amount: 89, currency: "CHF", seller: "Händler", url: "https://c.example", note: null }],
        food_pairing: "Lamm",
        uncertainties: "",
      },
      sources: [{ title: "A", url: "https://a.example/1" }],
      researchedAt: "2026-11-29T15:00:00.000Z",
      costChf: 0.2,
    };
    const w = draftToWine(res, "cellar");
    expect(w.external_ratings).toEqual([
      { source: "Wine Advocate", score: "94", url: "https://a.example/1", checked_on: "2026-11-29" },
      { source: "Suckling", score: "95 (Jahrgang 2018)", url: "https://b.example/2", checked_on: "2026-11-29" },
    ]);
    expect(w.status).toBe("cellar");
    expect((w.research as { prices: unknown[] }).prices).toHaveLength(1);
  });
});
