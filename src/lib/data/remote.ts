/**
 * Supabase persistence. All reads are filtered by user_id explicitly:
 * admins can READ every member's rows (RLS), so the own-data views must
 * never rely on RLS alone for scoping.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase/client";
import { currentVersions, type DataTable, dbToRows, type LoadedRows, rowsToDB, TABLE_ORDER } from "./mapping";
import { emptyDB as _emptyDB, type HedonistDB, type Recipe, type RecipeVersion } from "./types";

const PAGE = 1000;

/** Untyped view for generic per-table helpers (row types are enforced in mapping.ts). */
const sb = () => supabase() as unknown as SupabaseClient;
const CHUNK = 500;

export class RemoteError extends Error {}

function fail(action: string, e: { message: string } | null): never {
  throw new RemoteError(`${action}: ${e?.message ?? "Unbekannter Fehler"}`);
}

async function selectAll<K extends DataTable>(table: K, userId: string): Promise<LoadedRows[K]> {
  const out: LoadedRows[K] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb()
      .from(table)
      .select("*")
      .eq("user_id", userId)
      .range(from, from + PAGE - 1);
    if (error) fail(`Laden (${table})`, error);
    out.push(...((data ?? []) as unknown as LoadedRows[K]));
    if (!data || data.length < PAGE) return out;
  }
}

export async function loadDB(userId: string): Promise<HedonistDB> {
  const entries = await Promise.all(TABLE_ORDER.map(async (t) => [t, await selectAll(t, userId)] as const));
  const rows = Object.fromEntries(entries) as unknown as LoadedRows;
  const { data: profile, error } = await supabase()
    .from("profiles")
    .select("display_name, ai_monthly_budget_chf")
    .eq("id", userId)
    .maybeSingle();
  if (error) fail("Profil laden", error);
  return rowsToDB(rows, {
    aiMonthlyBudgetChf: Number(profile?.ai_monthly_budget_chf ?? 10),
    displayName: profile?.display_name ?? undefined,
  });
}

/** Inserts a whole database (import, sample data). Parents first. */
export async function insertDB(db: HedonistDB, userId: string): Promise<void> {
  const rows = dbToRows(db, userId);
  for (const table of TABLE_ORDER) {
    const list = rows[table];
    for (let i = 0; i < list.length; i += CHUNK) {
      const { error } = await sb().from(table).insert(list.slice(i, i + CHUNK) as Record<string, unknown>[]);
      if (error) fail(`Speichern (${table})`, error);
    }
  }
  const cvs = currentVersions(db);
  for (let i = 0; i < cvs.length; i += 20) {
    const results = await Promise.all(
      cvs.slice(i, i + 20).map((c) =>
        supabase().from("recipes").update({ current_version_id: c.current_version_id }).eq("id", c.id).eq("user_id", userId),
      ),
    );
    const bad = results.find((r) => r.error);
    if (bad?.error) fail("Speichern (Rezeptversionen)", bad.error);
  }
}

/** Top-level tables; children are removed by ON DELETE CASCADE. */
const ROOTS = ["entity_links", "menus", "cooking_sessions", "recipes", "restaurant_visits", "restaurants", "inspirations"] as const;

export async function deleteSample(userId: string): Promise<void> {
  for (const t of ROOTS) {
    const { error } = await sb().from(t).delete().eq("user_id", userId).eq("is_sample", true);
    if (error) fail(`Löschen (${t})`, error);
  }
}

export async function deleteAll(userId: string): Promise<void> {
  for (const t of [...ROOTS, "kitchen_equipment"] as const) {
    const { error } = await sb().from(t).delete().eq("user_id", userId);
    if (error) fail(`Löschen (${t})`, error);
  }
}

// ---------------------------------------------------------------------------
// Single-recipe operations
// ---------------------------------------------------------------------------


/** Inserts a brand-new recipe (incl. its versions). */
export async function createRecipe(recipe: Recipe, userId: string): Promise<void> {
  const db = _emptyDB();
  db.recipes = [recipe];
  await insertDB(db, userId);
}

/** Updates recipe-level fields only (favourite, rating, notes, status …). */
export async function updateRecipeMeta(recipe: Recipe, userId: string): Promise<void> {
  const db = _emptyDB();
  db.recipes = [{ ...recipe, versions: [] }];
  const row = { ...dbToRows(db, userId).recipes[0] } as Record<string, unknown>;
  delete row.id;
  delete row.user_id;
  delete row.created_at;
  row.current_version_id = recipe.currentVersionId ?? null;
  row.updated_at = new Date().toISOString();
  const { error } = await sb().from("recipes").update(row).eq("id", recipe.id).eq("user_id", userId);
  if (error) fail("Speichern (Rezept)", error);
}

/**
 * Saves edited content as a NEW version. The previous active version is
 * kept as «superseded» – originals are never overwritten.
 */
export async function saveNewVersion(recipe: Recipe, version: RecipeVersion, userId: string): Promise<void> {
  const db = _emptyDB();
  db.recipes = [{ ...recipe, versions: [version] }];
  const rows = dbToRows(db, userId);
  const { error: e1 } = await sb()
    .from("recipe_versions")
    .update({ state: "superseded" })
    .eq("recipe_id", recipe.id)
    .eq("user_id", userId)
    .eq("state", "active");
  if (e1) fail("Speichern (Version)", e1);
  for (const table of TABLE_ORDER) {
    if (table === "recipes" || !rows[table].length) continue;
    const { error } = await sb().from(table).insert(rows[table] as Record<string, unknown>[]);
    if (error) fail(`Speichern (${table})`, error);
  }
  await updateRecipeMeta({ ...recipe, currentVersionId: version.id }, userId);
}

/** Makes an older version the active one again (no data is deleted). */
export async function restoreVersion(recipe: Recipe, versionId: string, userId: string): Promise<void> {
  const { error: e1 } = await sb().from("recipe_versions").update({ state: "superseded" }).eq("recipe_id", recipe.id).eq("user_id", userId).eq("state", "active");
  if (e1) fail("Version wiederherstellen", e1);
  const { error: e2 } = await sb().from("recipe_versions").update({ state: "active" }).eq("id", versionId).eq("user_id", userId);
  if (e2) fail("Version wiederherstellen", e2);
  await updateRecipeMeta({ ...recipe, currentVersionId: versionId }, userId);
}

export async function deleteRecipe(id: string, userId: string): Promise<void> {
  const { data: media } = await sb().from("media").select("storage_path").eq("user_id", userId).eq("entity", "recipe").eq("entity_id", id);
  const paths = (media ?? []).map((m: { storage_path: string }) => m.storage_path);
  if (paths.length) await sb().storage.from("media").remove(paths);
  await sb().from("media").delete().eq("user_id", userId).eq("entity", "recipe").eq("entity_id", id);
  const { error } = await sb().from("recipes").delete().eq("id", id).eq("user_id", userId);
  if (error) fail("Löschen (Rezept)", error);
}

// ---------------------------------------------------------------------------
// Media (private Storage bucket «media», path <userId>/recipe/<recipeId>/<file>)
// ---------------------------------------------------------------------------

export interface MediaItem {
  id: string;
  entity: string;
  entityId: string;
  role: string;
  path: string;
  caption?: string;
  position: number;
  url?: string;
}

export async function loadMedia(userId: string): Promise<MediaItem[]> {
  const { data, error } = await sb().from("media").select("*").eq("user_id", userId).order("position");
  if (error) fail("Laden (Fotos)", error);
  const rows = (data ?? []) as { id: string; entity: string; entity_id: string; role: string; storage_path: string; caption: string | null; position: number }[];
  if (!rows.length) return [];
  const { data: signed } = await sb().storage.from("media").createSignedUrls(rows.map((r) => r.storage_path), 60 * 60 * 12);
  const urls = new Map((signed ?? []).map((s: { path: string | null; signedUrl: string | null }) => [s.path, s.signedUrl]));
  return rows.map((r) => ({
    id: r.id,
    entity: r.entity,
    entityId: r.entity_id,
    role: r.role,
    path: r.storage_path,
    caption: r.caption ?? undefined,
    position: r.position,
    url: urls.get(r.storage_path) ?? undefined,
  }));
}

export async function uploadRecipePhoto(file: File, recipeId: string, userId: string, role: "cover" | "gallery", position: number, entity: "recipe" | "wine" = "recipe"): Promise<void> {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${userId}/${entity}/${recipeId}/${crypto.randomUUID()}.${ext}`;
  const { error: up } = await sb().storage.from("media").upload(path, file, { contentType: file.type || "image/jpeg", upsert: false });
  if (up) fail("Foto hochladen", up);
  if (role === "cover") {
    await sb().from("media").update({ role: "gallery" }).eq("user_id", userId).eq("entity", entity).eq("entity_id", recipeId).eq("role", "cover");
  }
  const { error } = await sb().from("media").insert({ user_id: userId, entity, entity_id: recipeId, role, storage_path: path, position });
  if (error) fail("Foto speichern", error);
}

export async function setCoverPhoto(mediaId: string, recipeId: string, userId: string): Promise<void> {
  await sb().from("media").update({ role: "gallery" }).eq("user_id", userId).eq("entity", "recipe").eq("entity_id", recipeId).eq("role", "cover");
  const { error } = await sb().from("media").update({ role: "cover" }).eq("id", mediaId).eq("user_id", userId);
  if (error) fail("Titelbild", error);
}

export async function deletePhoto(item: MediaItem, userId: string): Promise<void> {
  await sb().storage.from("media").remove([item.path]);
  const { error } = await sb().from("media").delete().eq("id", item.id).eq("user_id", userId);
  if (error) fail("Foto löschen", error);
}
