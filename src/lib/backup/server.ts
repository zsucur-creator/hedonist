/**
 * Automatic backups (server only): a full JSON copy of every table row that
 * belongs to a user, stored in the private bucket «backups» at
 * <userId>/hedonist-<YYYY-MM-DD>.json. The newest KEEP files are kept.
 * Photos stay in the «media» bucket; the copy lists them (media rows).
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export const BACKUP_TABLES = [
  "recipes", "recipe_versions", "recipe_components", "recipe_ingredients", "recipe_steps", "step_ingredients",
  "media", "entity_links", "wines", "wine_tastings", "recipe_wines", "stock_items", "shopping_items",
  "cooking_sessions", "kitchen_equipment", "menus", "menu_courses", "restaurants", "restaurant_visits",
  "restaurant_awards", "visit_courses", "visit_ratings", "inspirations", "ai_conversations", "ai_messages",
] as const;

const KEEP = 12;

export async function backupUser(sb: SupabaseClient, userId: string, now = new Date()) {
  const tables: Record<string, unknown[]> = {};
  for (const t of BACKUP_TABLES) {
    const rows: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from(t).select("*").eq("user_id", userId).range(from, from + 999);
      if (error) throw new Error(`${t}: ${error.message}`);
      rows.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    tables[t] = rows;
  }
  const body = JSON.stringify({ app: "HEDONIST", kind: "automatic-backup", version: 1, createdAt: now.toISOString(), userId, tables });
  const stamp = now.toLocaleDateString("sv-SE", { timeZone: "Europe/Zurich" });
  const path = `${userId}/hedonist-${stamp}.json`;
  const { error } = await sb.storage.from("backups").upload(path, new Blob([body], { type: "application/json" }), { upsert: true, contentType: "application/json" });
  if (error) throw new Error(`Upload: ${error.message}`);

  // Prune old copies.
  const { data: files } = await sb.storage.from("backups").list(userId, { sortBy: { column: "name", order: "desc" }, limit: 100 });
  const old = (files ?? []).filter((f) => f.name.endsWith(".json")).slice(KEEP).map((f) => `${userId}/${f.name}`);
  if (old.length) await sb.storage.from("backups").remove(old);

  const rows = Object.values(tables).reduce((s, r) => s + r.length, 0);
  return { path, rows, bytes: body.length };
}
