import type { ComponentKind, InspirationKind, MenuStatus, RecipeStatus, RestaurantStatus } from "./data/types";

export const RECIPE_STATUS: Record<RecipeStatus, string> = {
  idea: "Idee",
  development: "Entwurf",
  tested: "Getestet",
  final: "Freigegeben",
};

export const RESTAURANT_STATUS: Record<RestaurantStatus, string> = {
  discovered: "Entdeckt",
  wishlist: "Wunschliste",
  visit_planned: "Besuch geplant",
  reserved: "Reserviert",
  visited: "Besucht",
  favorite: "Favorit",
  revisit: "Erneut besuchen",
};

export const COMPONENT_KIND: Record<ComponentKind, string> = {
  main: "Hauptkomponente",
  sauce: "Sauce",
  puree: "Püree",
  vegetable: "Gemüse",
  garnish: "Garnitur",
  crunch: "Crunch",
  oil_emulsion: "Öl / Emulsion",
  other: "Weitere",
};

export const INSPIRATION_KIND: Record<InspirationKind, string> = {
  dish: "Gericht",
  restaurant_dish: "Restaurantgericht",
  photo: "Food-Fotografie",
  flavor_pairing: "Geschmackskombination",
  technique: "Kochtechnik",
  plating: "Anrichteidee",
  ingredient: "Zutat",
  texture: "Textur",
  sauce: "Sauce",
  fermentation: "Fermentation",
  article: "Artikel",
  book: "Buch",
  video: "Video",
  idea: "Eigene Idee",
};

export const MENU_STATUS: Record<MenuStatus, string> = { draft: "Entwurf", planned: "Geplant", done: "Durchgeführt" };

/** Price category 1–4, shown as «CHF ●●●○». */
export function priceLevel(level?: number): string | null {
  if (!level) return null;
  return `CHF ${"●".repeat(level)}${"○".repeat(4 - level)}`;
}
