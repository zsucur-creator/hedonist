/**
 * Supabase persistence. All reads are filtered by user_id explicitly:
 * admins can READ every member's rows (RLS), so the own-data views must
 * never rely on RLS alone for scoping.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase/client";
import { currentVersions, type DataTable, dbToRows, type LoadedRows, rowsToDB, TABLE_ORDER } from "./mapping";
import type { HedonistDB } from "./types";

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
