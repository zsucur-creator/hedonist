/** Pure, testable read models for the dashboard and module overviews. */
import type { HedonistDB, Menu, Recipe, RecipeStatus, Restaurant } from "./types";

const byUpdatedDesc = (a: { updatedAt: string }, b: { updatedAt: string }) => b.updatedAt.localeCompare(a.updatedAt);
const active = (r: Recipe) => !r.archivedAt;

export function recentRecipes(db: HedonistDB, limit = 4): Recipe[] {
  return db.recipes.filter(active).sort(byUpdatedDesc).slice(0, limit);
}

export function favoriteRecipes(db: HedonistDB, limit = 6): Recipe[] {
  return db.recipes
    .filter((r) => active(r) && r.isFavorite)
    .sort((a, b) => (b.personalRating ?? 0) - (a.personalRating ?? 0) || byUpdatedDesc(a, b))
    .slice(0, limit);
}

/** Recipes that are still being worked on (idea → development). */
export function recipesInDevelopment(db: HedonistDB, limit = 5): Recipe[] {
  return db.recipes
    .filter((r) => active(r) && (r.status === "development" || r.status === "idea"))
    .sort((a, b) => (a.status === b.status ? byUpdatedDesc(a, b) : a.status === "development" ? -1 : 1))
    .slice(0, limit);
}

export function upcomingMenus(db: HedonistDB, now = new Date(), limit = 3): Menu[] {
  const t = now.toISOString();
  return db.menus
    .filter((m) => m.status !== "done" && (!m.eventAt || m.eventAt >= t))
    .sort((a, b) => (a.eventAt ?? "9999").localeCompare(b.eventAt ?? "9999"))
    .slice(0, limit);
}

export function restaurantWishlist(db: HedonistDB, limit = 5): Restaurant[] {
  const order: Restaurant["status"][] = ["reserved", "visit_planned", "wishlist", "revisit"];
  return db.restaurants
    .filter((r) => order.includes(r.status))
    .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || a.name.localeCompare(b.name, "de-CH"))
    .slice(0, limit);
}

export function savedRestaurants(db: HedonistDB, limit = 5): Restaurant[] {
  const visitCount = new Map<string, number>();
  db.visits.forEach((v) => visitCount.set(v.restaurantId, (visitCount.get(v.restaurantId) ?? 0) + 1));
  return db.restaurants
    .filter((r) => r.isFavorite || r.status === "visited" || r.status === "favorite")
    .sort((a, b) => (visitCount.get(b.id) ?? 0) - (visitCount.get(a.id) ?? 0) || byUpdatedDesc(a, b))
    .slice(0, limit);
}

export function recentInspirations(db: HedonistDB, limit = 4) {
  return [...db.inspirations].sort(byUpdatedDesc).slice(0, limit);
}

export interface Stats {
  recipes: number;
  byStatus: Record<RecipeStatus, number>;
  cookedSessions: number;
  restaurantsVisited: number;
  wishlist: number;
  visitsThisYear: number;
  spendThisYearChf: number;
  inspirations: number;
}

export function computeStats(db: HedonistDB, now = new Date()): Stats {
  const year = String(now.getFullYear());
  const byStatus: Record<RecipeStatus, number> = { idea: 0, development: 0, tested: 0, final: 0 };
  const live = db.recipes.filter(active);
  live.forEach((r) => byStatus[r.status]++);
  const visitsThisYear = db.visits.filter((v) => v.visitedOn.startsWith(year));
  return {
    recipes: live.length,
    byStatus,
    cookedSessions: db.cookingSessions.filter((s) => s.status === "finished").length,
    restaurantsVisited: new Set(db.visits.map((v) => v.restaurantId)).size,
    wishlist: db.restaurants.filter((r) => r.status === "wishlist").length,
    visitsThisYear: visitsThisYear.length,
    spendThisYearChf: visitsThisYear.reduce((s, v) => s + (v.spendChf ?? 0), 0),
    inspirations: db.inspirations.length,
  };
}

export function isEmpty(db: HedonistDB): boolean {
  return !db.recipes.length && !db.restaurants.length && !db.inspirations.length && !db.menus.length;
}
