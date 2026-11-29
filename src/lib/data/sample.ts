/**
 * Optional sample data so the interface can be explored before real
 * content exists. Every record carries `sample: true`, shows a «Beispiel»
 * badge and can be removed in Settings in one step.
 * Restaurants are FICTIONAL and deliberately carry no awards.
 */
import { newId } from "@/lib/utils";
import type { HedonistDB, Recipe, RecipeComponent, RecipeVersion } from "./types";

/** Timestamp n days ago at roughly `hour` Zurich time (CET), never in the future for past dates. */
const daysAgo = (n: number, hour = 18) => {
  const now = new Date();
  const d = new Date(now);
  d.setUTCDate(d.getUTCDate() - n);
  d.setUTCHours(hour - 1, 0, 0, 0);
  if (n >= 0 && d > now) return new Date(now.getTime() - 60 * 60_000).toISOString();
  return d.toISOString();
};
const inDays = (n: number, hour = 19) => daysAgo(-n, hour);
const isoDate = (n: number) => daysAgo(n).slice(0, 10);

function component(name: string, kind: RecipeComponent["kind"], ingredients: [string, number | undefined, string | undefined, string?][], steps: string[]): RecipeComponent {
  return {
    id: newId(),
    name,
    kind,
    ingredients: ingredients.map(([n, q, u, p]) => ({
      id: newId(),
      name: n,
      quantity: q,
      unit: u,
      preparation: p,
      scalable: u !== "Prise",
      alternatives: [],
    })),
    steps: steps.map((t) => ({ id: newId(), title: t, equipment: [], dependsOn: [], ingredients: [] })),
  };
}

function recipe(p: Partial<Recipe> & Pick<Recipe, "title" | "status">, version: Omit<RecipeVersion, "id" | "versionNumber" | "origin" | "state" | "createdAt">, updatedDaysAgo: number): Recipe {
  const v: RecipeVersion = { id: newId(), versionNumber: 1, origin: "manual", state: "active", createdAt: daysAgo(updatedDaysAgo + 10), ...version };
  return {
    id: newId(),
    isFavorite: false,
    tags: [],
    collections: [],
    servingsUnit: "persons",
    isReconstruction: false,
    sources: [],
    openFields: [],
    versions: [v],
    currentVersionId: v.id,
    createdAt: daysAgo(updatedDaysAgo + 10),
    updatedAt: daysAgo(updatedDaysAgo, 21),
    sample: true,
    ...p,
  };
}

export function buildSampleData(): Omit<HedonistDB, "schemaVersion" | "profile"> {
  const veal = recipe(
    {
      title: "Kalbsbäckchen, Knollensellerie, Haselnuss",
      description: "Lange geschmorte Bäckchen mit seidigem Selleriepüree, gerösteten Haselnüssen und glänzendem Jus.",
      category: "Hauptgang",
      cuisine: "Moderne Schweizer Küche",
      difficulty: 4,
      status: "tested",
      isFavorite: true,
      personalRating: 4.5,
      tags: ["Herbst", "Schmoren", "Fine Dining"],
    },
    {
      servings: 4,
      prepMinutes: 45,
      cookMinutes: 210,
      restMinutes: 20,
      components: [
        component("Kalbsbäckchen", "main", [["Kalbsbäckchen", 800, "g", "pariert"], ["Kalbsfond", 1, "l"], ["Rotwein", 300, "ml"]], ["Bäckchen anbraten", "Mit Rotwein ablöschen", "Im Ofen bei 150 °C schmoren"]),
        component("Selleriepüree", "puree", [["Knollensellerie", 400, "g", "gewürfelt"], ["Vollrahm", 150, "ml"], ["Butter", 40, "g"], ["Salz", 1, "Prise"]], ["Sellerie in Rahm weich garen", "Fein mixen und passieren"]),
        component("Haselnuss-Crunch", "crunch", [["Haselnüsse", 60, "g", "geröstet"], ["Panko", 20, "g"]], ["Haselnüsse rösten und hacken"]),
      ],
    },
    2,
  );
  const sauce = recipe(
    {
      title: "Beurre blanc mit Yuzu",
      description: "Klassische Buttersauce, frisch und präzise durch Yuzu.",
      category: "Sauce",
      cuisine: "Französisch",
      difficulty: 3,
      status: "final",
      isFavorite: true,
      personalRating: 5,
      tags: ["Sauce", "Emulsion", "Fisch"],
    },
    { servings: 4, prepMinutes: 10, cookMinutes: 20, components: [component("Beurre blanc", "sauce", [["Schalotten", 40, "g", "fein gewürfelt"], ["Weisswein", 150, "ml"], ["Butter", 200, "g", "kalt, gewürfelt"], ["Yuzusaft", 15, "ml"]], ["Reduktion ansetzen", "Butter einmontieren"])] },
    5,
  );
  const sea = recipe(
    {
      title: "Saibling, Lauch-Asche, Buttermilch",
      description: "Entwicklung: Konfierter Saibling mit verkohltem Lauch und gebrochener Buttermilch-Dill-Sauce.",
      category: "Vorspeise",
      cuisine: "Nordisch",
      difficulty: 4,
      status: "development",
      tags: ["Fisch", "Saison", "Säure"],
    },
    { servings: 2, prepMinutes: 30, cookMinutes: 25, components: [component("Saibling", "main", [["Saiblingsfilet", 240, "g"]], ["Bei 48 °C konfieren"]), component("Buttermilch-Dill-Sauce", "sauce", [["Buttermilch", 150, "ml"], ["Dillöl", 20, "ml"]], ["Dillöl einträufeln"])] },
    0,
  );
  const idea = recipe(
    {
      title: "Kürbis, Miso, braune Butter",
      description: "Idee nach einem Restaurantbesuch: Texturen vom Kürbis, Miso-Karamell, Kürbiskern-Praliné.",
      category: "Vorspeise",
      status: "idea",
      tags: ["Herbst", "Umami"],
    },
    { servings: 4, components: [] },
    7,
  );
  const recipes = [veal, sauce, sea, idea];

  const now = new Date().toISOString();
  const r = (name: string, city: string, countryCode: string, lat: number, lng: number, status: HedonistDB["restaurants"][number]["status"], cuisine: string, priceLevel: 1 | 2 | 3 | 4) => ({
    id: newId(),
    name,
    city,
    countryCode,
    latitude: lat,
    longitude: lng,
    status,
    cuisine,
    priceLevel,
    isFavorite: status === "favorite",
    tags: [],
    awards: [],
    notes: "Fiktives Beispielrestaurant.",
    createdAt: now,
    updatedAt: now,
    sample: true as const,
  });
  const restaurants = [
    r("Atelier Lindengarten", "Zürich", "CH", 47.3769, 8.5417, "favorite", "Modern Alpin", 4),
    r("Maison Brume", "Lausanne", "CH", 46.5197, 6.6323, "wishlist", "Französisch, saisonal", 4),
    r("Hof zur Quelle", "Luzern", "CH", 47.0502, 8.3093, "reserved", "Farm to Table", 3),
    r("Kōji Bar", "Basel", "CH", 47.5596, 7.5886, "wishlist", "Japanisch-europäisch", 3),
  ];

  const visits = [
    {
      id: newId(),
      restaurantId: restaurants[0].id,
      visitedOn: isoDate(12),
      occasion: "Geburtstag",
      companions: "Zu zweit",
      menuName: "Herbstmenü, 7 Gänge",
      winePairing: true,
      spendChf: 640,
      impressions: "Herausragender Umgang mit Säure. Der Kürbisgang war die Inspiration für eine eigene Entwicklung.",
      courses: [{ id: newId(), name: "Kürbis, Miso, Kerne", rating: 9 }],
      ratings: { taste: 9, creativity: 9, productQuality: 10, craftsmanship: 9, presentation: 8, service: 9, ambience: 8, value: 7, overall: 9 },
      createdAt: daysAgo(12),
      sample: true as const,
    },
  ];

  const inspirations = [
    { id: newId(), kind: "flavor_pairing" as const, title: "Sellerie × Haselnuss × Trüffel", body: "Erdig, nussig, tief. Haselnuss geröstet für Bitterkeit.", tags: ["Herbst"], createdAt: daysAgo(3), updatedAt: daysAgo(3), sample: true as const },
    { id: newId(), kind: "technique" as const, title: "Fisch bei 48 °C konfieren", body: "Glasige Textur, präzise mit Thermometer kontrollieren.", tags: ["Fisch", "Sous-vide"], createdAt: daysAgo(6), updatedAt: daysAgo(6), sample: true as const },
    { id: newId(), kind: "restaurant_dish" as const, title: "Kürbisgang im Atelier Lindengarten", body: "Drei Texturen, Miso-Karamell, salzige Kerne.", tags: ["Kürbis"], createdAt: daysAgo(12), updatedAt: daysAgo(12), sample: true as const },
  ];

  const links = [
    { id: newId(), fromType: "visit" as const, fromId: visits[0].id, toType: "inspiration" as const, toId: inspirations[2].id, relation: "inspired", createdAt: daysAgo(12), sample: true as const },
    { id: newId(), fromType: "inspiration" as const, fromId: inspirations[2].id, toType: "recipe" as const, toId: idea.id, relation: "developed_into", createdAt: daysAgo(7), sample: true as const },
  ];

  const menus = [
    {
      id: newId(),
      title: "Herbstdinner mit Freunden",
      occasion: "Dinner zu Hause",
      guests: 6,
      eventAt: inDays(6),
      season: "Herbst",
      status: "planned" as const,
      courses: [
        { id: newId(), title: "Saibling, Lauch-Asche, Buttermilch", recipeId: sea.id },
        { id: newId(), title: "Kalbsbäckchen, Knollensellerie, Haselnuss", recipeId: veal.id },
      ],
      createdAt: daysAgo(4),
      updatedAt: daysAgo(1),
      sample: true as const,
    },
  ];

  const cookingSessions = [
    {
      id: newId(),
      recipeId: veal.id,
      versionId: veal.versions[0].id,
      servings: 4,
      status: "finished" as const,
      completedStepIds: [],
      startedAt: daysAgo(9, 15),
      finishedAt: daysAgo(9, 20),
      rating: 4.5,
      createdAt: daysAgo(9, 15),
      updatedAt: daysAgo(9, 20),
      sample: true as const,
    },
  ];

  return { equipment: [], recipes, cookingSessions, restaurants, visits, inspirations, links, menus };
}

export function hasSampleData(db: HedonistDB): boolean {
  return [db.recipes, db.restaurants, db.visits, db.inspirations, db.menus, db.cookingSessions, db.links].some((c) =>
    c.some((x) => x.sample),
  );
}

export function addSampleData(db: HedonistDB): void {
  const s = buildSampleData();
  db.recipes.push(...s.recipes);
  db.restaurants.push(...s.restaurants);
  db.visits.push(...s.visits);
  db.inspirations.push(...s.inspirations);
  db.links.push(...s.links);
  db.menus.push(...s.menus);
  db.cookingSessions.push(...s.cookingSessions);
}

export function removeSampleData(db: HedonistDB): void {
  db.recipes = db.recipes.filter((x) => !x.sample);
  db.restaurants = db.restaurants.filter((x) => !x.sample);
  db.visits = db.visits.filter((x) => !x.sample);
  db.inspirations = db.inspirations.filter((x) => !x.sample);
  db.links = db.links.filter((x) => !x.sample);
  db.menus = db.menus.filter((x) => !x.sample);
  db.cookingSessions = db.cookingSessions.filter((x) => !x.sample);
}
