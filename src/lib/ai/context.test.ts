import { describe, expect, it } from "vitest";
import { newRecipe } from "@/lib/recipes/edit";
import { buildLibrary, improvementToVersion, recipeToText } from "./context";
import { emptyDB } from "@/lib/data/types";

const recipe = () => {
  const r = newRecipe();
  r.title = "Kalbsbries";
  r.category = "Fleisch";
  r.versions[0].components[0].name = "Bries";
  r.versions[0].components[0].ingredients = [{ id: "i1", name: "Kalbsbries", quantity: 400, unit: "g", scalable: true, alternatives: [] }];
  r.versions[0].components[0].steps = [{ id: "s1", title: "Wässern", equipment: [], dependsOn: [], ingredients: [] }];
  return r;
};

describe("HEDONIST KI context", () => {
  it("serialises a recipe with scaled amounts", () => {
    const r = recipe();
    const t = recipeToText(r, r.versions[0], 8);
    expect(t).toContain("Titel: Kalbsbries");
    expect(t).toContain("800 g Kalbsbries");
    expect(t).toContain("1. Wässern");
  });

  it("lists recipes with ids and skips drunk wines", () => {
    const db = { ...emptyDB(), recipes: [recipe()] };
    const lib = buildLibrary(db, [{ id: "w1", producer: "Gaja", name: "Barbaresco", vintage: null, status: "wishlist", bottles: null } as never, { id: "w2", name: "Alt", status: "drunk" } as never], []);
    expect(lib).toContain(`[${db.recipes[0].id}] Kalbsbries (Fleisch)`);
    expect(lib).toContain("Gaja Barbaresco – Wunschliste");
    expect(lib).not.toContain("Alt");
  });

  it("turns an improvement into a new active version that keeps the old one", () => {
    const r = recipe();
    const v = improvementToVersion(r, r.versions[0], {
      summary: "Knuspriger und präziser",
      suggestions: [{ area: "Technik", text: "Bries vorher pochieren" }],
      revised: {
        servings: 4,
        time_text: "1 Stunde",
        components: [{ name: "Bries", ingredients: [{ quantity: 400, quantity_max: null, unit: "g", name: "Kalbsbries", preparation: null, optional: false }], steps: [{ title: "Pochieren", duration_minutes: 3, temperature_c: 90, chef_note: null }] }],
        plating: "",
        tips: "",
        wine_pairing: "Meursault",
      },
    });
    expect(v.versionNumber).toBe(2);
    expect(v.origin).toBe("ai_proposal");
    expect(v.parentVersionId).toBe(r.versions[0].id);
    expect(v.components[0].kind).toBe(r.versions[0].components[0].kind);
    expect(v.components[0].steps[0].timerSeconds).toBe(180);
    expect(v.tips).toContain("Technik: Bries vorher pochieren");
    expect(v.changeSummary).toBe("Verbessert: Knuspriger und präziser");
  });
});
