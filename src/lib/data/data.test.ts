import { describe, expect, it } from "vitest";
import { buildExport, readImport } from "./backup";
import { addSampleData, hasSampleData, removeSampleData } from "./sample";
import { computeStats, favoriteRecipes, recentRecipes, recipesInDevelopment, restaurantWishlist, upcomingMenus } from "./selectors";
import { emptyDB } from "./types";

function sampleDB() {
  const db = emptyDB();
  addSampleData(db);
  return db;
}

describe("selectors", () => {
  it("orders recent recipes by last update", () => {
    const rec = recentRecipes(sampleDB());
    expect(rec.length).toBe(4);
    expect(rec[0].title).toMatch(/Saibling/);
  });
  it("lists only favourites, best rated first", () => {
    const fav = favoriteRecipes(sampleDB());
    expect(fav.map((r) => r.isFavorite)).toEqual([true, true]);
    expect(fav[0].personalRating).toBe(5);
  });
  it("puts development before ideas", () => {
    expect(recipesInDevelopment(sampleDB()).map((r) => r.status)).toEqual(["development", "idea"]);
  });
  it("prioritises reserved restaurants on the wishlist", () => {
    expect(restaurantWishlist(sampleDB())[0].status).toBe("reserved");
  });
  it("hides past menus", () => {
    const db = sampleDB();
    db.menus[0].eventAt = "2000-01-01T00:00:00.000Z";
    expect(upcomingMenus(db)).toHaveLength(0);
  });
  it("ignores archived recipes in stats", () => {
    const db = sampleDB();
    db.recipes[0].archivedAt = new Date().toISOString();
    expect(computeStats(db).recipes).toBe(3);
  });
  it("sums this year's spend", () => {
    const s = computeStats(sampleDB());
    expect(s.cookedSessions).toBe(1);
    expect(s.wishlist).toBe(2);
  });
});

describe("sample data", () => {
  it("can be removed without touching own data", () => {
    const db = sampleDB();
    db.recipes.push({ ...db.recipes[0], id: "own", sample: undefined });
    removeSampleData(db);
    expect(hasSampleData(db)).toBe(false);
    expect(db.recipes.map((r) => r.id)).toEqual(["own"]);
  });
  it("never contains awards (no invented ratings)", () => {
    expect(sampleDB().restaurants.every((r) => r.awards.length === 0)).toBe(true);
  });
});

describe("backup", () => {
  it("round-trips an export", () => {
    const db = sampleDB();
    const r = readImport(JSON.stringify(buildExport(db)));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.db).toEqual(db);
  });
  it("rejects invalid files with a readable message", () => {
    expect(readImport("{nope")).toEqual({ ok: false, error: "Die Datei ist kein gültiges JSON." });
    const r = readImport(JSON.stringify({ schemaVersion: 1, recipes: [{ id: "x" }] }));
    expect(r.ok).toBe(false);
  });
});
