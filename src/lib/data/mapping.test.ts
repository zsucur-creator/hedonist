import { describe, expect, it } from "vitest";
import { currentVersions, dbToRows, type LoadedRows, rowsToDB, TABLE_ORDER } from "./mapping";
import { addSampleData } from "./sample";
import { emptyDB } from "./types";

const USER = "11111111-1111-1111-1111-111111111111";

/** Simulates what Postgres returns: inserted rows plus column defaults. */
function asLoaded(db: ReturnType<typeof emptyDB>): LoadedRows {
  const rows = dbToRows(db, USER) as unknown as LoadedRows;
  const cv = new Map(currentVersions(db).map((x) => [x.id, x.current_version_id]));
  rows.recipes.forEach((r) => {
    r.current_version_id = cv.get(r.id) ?? null;
    (r as { cover_media_id: string | null }).cover_media_id = null;
  });
  return rows;
}

describe("mapping app model ⇄ tables", () => {
  it("round-trips the full sample database without loss", () => {
    const db = emptyDB();
    addSampleData(db);
    const back = rowsToDB(asLoaded(db), db.profile);
    expect(back).toEqual(db);
  });

  it("writes every row with the owner's user_id", () => {
    const db = emptyDB();
    addSampleData(db);
    const rows = dbToRows(db, USER);
    for (const t of TABLE_ORDER) for (const r of rows[t]) expect((r as { user_id?: string }).user_id).toBe(USER);
  });

  it("keeps component, ingredient and step order via position", () => {
    const db = emptyDB();
    addSampleData(db);
    const loaded = asLoaded(db);
    loaded.recipe_ingredients.reverse();
    loaded.recipe_components.reverse();
    expect(rowsToDB(loaded, db.profile).recipes).toEqual(db.recipes);
  });

  it("marks sample data", () => {
    const db = emptyDB();
    addSampleData(db);
    expect(dbToRows(db, USER).recipes.every((r) => r.is_sample)).toBe(true);
  });
});
