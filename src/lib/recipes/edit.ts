/** Helpers for creating, duplicating and parsing recipes in the editor. */
import type { Ingredient, Recipe, RecipeComponent, RecipeStep, RecipeVersion } from "@/lib/data/types";
import { newId } from "@/lib/utils";

const UNITS: Record<string, string> = {
  g: "g", kg: "kg", ml: "ml", l: "l", el: "EL", tl: "TL", prise: "Prise", prisen: "Prise",
  zehe: "Zehe", zehen: "Zehe", zweig: "Zweig", zweige: "Zweig", filet: "Filet", filets: "Filet",
  stk: "Stk", "stk.": "Stk", stück: "Stk", bund: "Bund", scheibe: "Scheibe", scheiben: "Scheibe", dl: "dl", cl: "cl",
};
export const UNIT_OPTIONS = ["", "g", "kg", "ml", "dl", "cl", "l", "EL", "TL", "Stk", "Zehe", "Zweig", "Bund", "Scheibe", "Filet", "Prise"];

function num(s: string): number {
  let t = s.trim().replace(/[’']/g, "");
  let total = 0;
  for (const [f, v] of [["½", 0.5], ["¼", 0.25], ["¾", 0.75]] as const) {
    if (t.includes(f)) {
      total += v;
      t = t.replace(f, "").trim();
    }
  }
  if (t) total += parseFloat(t.replace(",", "."));
  return total;
}

/** Parses «100–150 ml Pastawasser, fein gehackt» into a structured ingredient. */
export function parseIngredientLine(line: string): Ingredient {
  const original = line.trim();
  let text = original.replace(/^[•\-–]\s*/, "");
  let isOptional = false;
  const opt = /^(optional|variante)\s*:\s*/i.exec(text);
  if (opt) {
    isOptional = true;
    text = text.slice(opt[0].length);
  }
  const ing: Ingredient = { id: newId(), name: text, scalable: true, alternatives: [], originalText: original };
  const m = /^(\d+½|\d+(?:[.,’']\d+)*|½|¼|¾)(?:\s*[–-]\s*(\d+½|\d+(?:[.,’']\d+)*))?\s*(.*)$/.exec(text);
  if (m && m[3]) {
    let rest = m[3].trim();
    const [first, ...others] = rest.split(/\s+/);
    if (UNITS[first.toLowerCase()]) {
      ing.unit = UNITS[first.toLowerCase()];
      rest = others.join(" ");
    }
    ing.quantity = num(m[1]);
    if (m[2]) ing.quantityMax = num(m[2]);
    const head = rest.split(", ")[0];
    if (rest.includes(", ") && head !== head.toLowerCase()) {
      ing.name = head;
      ing.preparation = rest.slice(head.length + 2);
    } else ing.name = rest;
    if (ing.unit === "Prise") ing.scalable = false;
  } else {
    ing.scalable = false;
  }
  if (isOptional || /\(optional\)/i.test(ing.name) || ing.preparation === "optional") ing.isOptional = true;
  return ing;
}

export function emptyStep(title = ""): RecipeStep {
  return { id: newId(), title, equipment: [], dependsOn: [], ingredients: [] };
}

export function emptyComponent(name = "Zutaten"): RecipeComponent {
  return { id: newId(), name, kind: "main", ingredients: [], steps: [] };
}

export function newRecipe(): Recipe {
  const now = new Date().toISOString();
  const v: RecipeVersion = {
    id: newId(),
    versionNumber: 1,
    origin: "manual",
    state: "active",
    servings: 4,
    createdAt: now,
    changeSummary: "Erste Fassung",
    components: [emptyComponent()],
  };
  return {
    id: newId(),
    title: "",
    status: "development",
    isFavorite: false,
    tags: [],
    collections: [],
    servingsUnit: "persons",
    isReconstruction: false,
    sources: [],
    openFields: [],
    versions: [v],
    currentVersionId: v.id,
    createdAt: now,
    updatedAt: now,
  };
}

/** Deep copy with fresh ids (all ids, incl. step → ingredient references). */
export function cloneVersion(v: RecipeVersion, patch: Partial<RecipeVersion> = {}): RecipeVersion {
  const ingMap = new Map<string, string>();
  const stepMap = new Map<string, string>();
  const comps = v.components.map((c) => ({
    ...structuredClone(c),
    id: newId(),
    ingredients: c.ingredients.map((i) => {
      const id = newId();
      ingMap.set(i.id, id);
      return { ...structuredClone(i), id };
    }),
    steps: c.steps.map((s) => {
      const id = newId();
      stepMap.set(s.id, id);
      return { ...structuredClone(s), id };
    }),
  }));
  for (const c of comps) {
    for (const s of c.steps) {
      s.ingredients = s.ingredients.filter((r) => ingMap.has(r.ingredientId)).map((r) => ({ ...r, ingredientId: ingMap.get(r.ingredientId)! }));
      s.dependsOn = s.dependsOn.filter((d) => stepMap.has(d)).map((d) => stepMap.get(d)!);
    }
  }
  return { ...structuredClone(v), id: newId(), components: comps, createdAt: new Date().toISOString(), ...patch };
}

export function duplicateRecipe(r: Recipe, current: RecipeVersion): Recipe {
  const now = new Date().toISOString();
  const v = cloneVersion(current, { versionNumber: 1, state: "active", origin: "duplicate", parentVersionId: undefined, changeSummary: `Kopie von «${r.title}»` });
  return {
    ...structuredClone(r),
    id: newId(),
    title: `${r.title} (Kopie)`,
    isFavorite: false,
    sample: undefined,
    coverMediaId: undefined,
    versions: [v],
    currentVersionId: v.id,
    createdAt: now,
    updatedAt: now,
  };
}
