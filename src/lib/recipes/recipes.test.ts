import { describe, expect, it } from "vitest";
import type { Ingredient, Recipe } from "@/lib/data/types";
import { extractDurations, matchesSearch, recipeCategories } from "./query";
import { formatAmount, scaleIngredient } from "./scale";
import { consolidate } from "./shopping";

const ing = (p: Partial<Ingredient>): Ingredient => ({ id: Math.random().toString(), name: "x", scalable: true, alternatives: [], ...p });

describe("scaling", () => {
  it("scales linearly from the original servings", () => {
    expect(scaleIngredient(ing({ quantity: 300, unit: "g", name: "Spaghetti" }), 4 / 3).amountText).toBe("400 g");
  });
  it("scales ranges on both ends", () => {
    expect(scaleIngredient(ing({ quantity: 100, quantityMax: 200, unit: "ml" }), 2).amountText).toBe("200–400 ml");
  });
  it("keeps non-scalable amounts (Prise)", () => {
    expect(scaleIngredient(ing({ quantity: 1, unit: "Prise", scalable: false }), 3).amountText).toBe("1 Prise");
  });
  it("uses fractions for spoons", () => {
    expect(scaleIngredient(ing({ quantity: 0.5, unit: "TL" }), 3).amountText).toBe("1½ TL");
    expect(formatAmount(0.25, "EL")).toBe("¼");
  });
  it("scales pieces (Bruschettas: 4 → 10)", () => {
    expect(scaleIngredient(ing({ quantity: 8, unit: "Filet" }), 10 / 4).amountText).toBe("20 Filet");
  });
  it("never changes the original ingredient", () => {
    const i = ing({ quantity: 300, unit: "g" });
    scaleIngredient(i, 5);
    expect(i.quantity).toBe(300);
  });
  it("leaves items without quantity untouched", () => {
    expect(scaleIngredient(ing({ name: "Salz und Pfeffer", scalable: false }), 2).amountText).toBe("");
  });
});

function recipe(title: string, servings: number, ings: Partial<Ingredient>[], extra: Partial<Recipe> = {}): Recipe {
  const vid = title + "-v";
  return {
    id: title,
    title,
    status: "final",
    isFavorite: false,
    tags: [],
    collections: [],
    servingsUnit: "persons",
    isReconstruction: false,
    sources: [],
    openFields: [],
    currentVersionId: vid,
    createdAt: "",
    updatedAt: "",
    versions: [
      { id: vid, versionNumber: 1, origin: "import", state: "active", servings, createdAt: "", components: [{ id: "c", name: "c", kind: "main", ingredients: ings.map(ing), steps: [] }] },
    ],
    ...extra,
  };
}

describe("shopping list", () => {
  it("sums identical ingredients with compatible units", () => {
    const a = recipe("A", 2, [{ name: "Butter", quantity: 20, unit: "g" }, { name: "Weisswein", quantity: 0.5, unit: "l" }]);
    const b = recipe("B", 4, [{ name: "butter", quantity: 40, unit: "g" }, { name: "Weisswein", quantity: 150, unit: "ml" }]);
    const lines = consolidate([{ recipe: a, servings: 4 }, { recipe: b, servings: 4 }]);
    expect(lines.find((l) => l.name.toLowerCase() === "butter")).toMatchObject({ quantity: 80, unit: "g" });
    expect(lines.find((l) => l.name === "Weisswein")).toMatchObject({ quantity: 1.15, unit: "l" });
  });
  it("keeps incompatible units separate and skips optional items", () => {
    const a = recipe("A", 4, [{ name: "Oregano", quantity: 1, unit: "TL" }, { name: "Oregano", quantity: 5, unit: "g" }, { name: "Zucker", quantity: 5, unit: "g", isOptional: true }]);
    const lines = consolidate([{ recipe: a, servings: 4 }]);
    expect(lines.filter((l) => l.name === "Oregano")).toHaveLength(2);
    expect(lines.some((l) => l.name === "Zucker")).toBe(false);
  });
  it("plans ranges with the upper bound", () => {
    const a = recipe("A", 4, [{ name: "Pastawasser", quantity: 100, quantityMax: 200, unit: "ml" }]);
    expect(consolidate([{ recipe: a, servings: 4 }])[0].quantity).toBe(200);
  });
});

describe("search & categories", () => {
  const r = recipe("Spaghettoni mit Languste", 4, [{ name: "Krustentierfond" }], { subcategory: "Pasta", category: "Hauptgänge", cuisine: "Dalmatinische Küche" });
  it("finds by ingredient, cuisine and accent-insensitive text", () => {
    expect(matchesSearch(r, "krustentier")).toBe(true);
    expect(matchesSearch(r, "dalmatinische languste")).toBe(true);
    expect(matchesSearch(r, "risotto")).toBe(false);
    expect(matchesSearch({ ...r, title: "Jakobsmuscheln auf Blumenkohlcrème" }, "creme")).toBe(true);
  });
  it("uses exactly one category (subcategory is information only)", () => {
    expect(recipeCategories(r)).toEqual(["Hauptgänge"]);
  });
  it("extracts timer durations from steps", () => {
    expect(extractDurations("20–25 Minuten sanft köcheln").map((d) => d.seconds)).toEqual([1200]);
    expect(extractDurations("45–60 Sekunden anbraten")[0].seconds).toBe(45);
    expect(extractDurations("mindestens 4 Stunden einfrieren")[0].seconds).toBe(14400);
    expect(extractDurations("1½–2 Minuten auf einer Seite")[0].seconds).toBe(90);
  });
});

import { cloneVersion, parseIngredientLine } from "./edit";

describe("editor helpers", () => {
  it("parses ingredient lines like the import", () => {
    expect(parseIngredientLine("100–150 ml Pastawasser")).toMatchObject({ quantity: 100, quantityMax: 150, unit: "ml", name: "Pastawasser" });
    expect(parseIngredientLine("1,5 kg Miesmuscheln")).toMatchObject({ quantity: 1.5, unit: "kg" });
    expect(parseIngredientLine("½ TL Chili")).toMatchObject({ quantity: 0.5, unit: "TL", name: "Chili" });
    expect(parseIngredientLine("Rindsfilet, für Rohverzehr geeignet")).toMatchObject({ name: "Rindsfilet, für Rohverzehr geeignet", scalable: false });
    expect(parseIngredientLine("320 g Rindsfilet, für Rohverzehr geeignet")).toMatchObject({ name: "Rindsfilet", preparation: "für Rohverzehr geeignet" });
    expect(parseIngredientLine("Optional: 5 g Zucker")).toMatchObject({ quantity: 5, isOptional: true });
    expect(parseIngredientLine("Salz und Pfeffer")).toMatchObject({ name: "Salz und Pfeffer", scalable: false });
  });
  it("clones versions with fresh ids and remapped references", () => {
    const i = parseIngredientLine("100 g Butter");
    const v = cloneVersion({
      id: "v1", versionNumber: 1, origin: "manual", state: "active", servings: 4, createdAt: "",
      components: [{ id: "c", name: "c", kind: "main", ingredients: [i], steps: [{ id: "s", title: "t", equipment: [], dependsOn: [], ingredients: [{ ingredientId: i.id }] }] }],
    });
    expect(v.id).not.toBe("v1");
    expect(v.components[0].ingredients[0].id).not.toBe(i.id);
    expect(v.components[0].steps[0].ingredients[0].ingredientId).toBe(v.components[0].ingredients[0].id);
  });
});

import { addMonths } from "@/components/kitchen/stock-view";

describe("stock dates", () => {
  it("clamps month ends", () => {
    expect(addMonths("2026-11-29", 3)).toBe("2027-02-28");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2026-11-15", 2)).toBe("2027-01-15");
  });
});

describe("menu categories", () => {
  it("adds «Vorratssaucen» for recipes with a stock sauce, ignores tags", async () => {
    const { recipeCategories: rc } = await import("./query");
    const v = { id: "v", versionNumber: 1, origin: "import", state: "active", servings: 3, createdAt: "", components: [], stockBatch: { servings: 12, ingredients: [] } };
    const r = { title: "Straccetti", category: "Pasta", tags: ["Fleisch"], versions: [v], currentVersionId: "v", collections: [] } as unknown as Recipe;
    expect(rc(r)).toEqual(["Pasta", "Vorratssaucen"]);
  });
});
