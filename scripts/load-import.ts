/**
 * Loads converted recipes (scripts/import_hedonist_json.py output) into the
 * account of the given e-mail address. Server-side only: needs the secret key.
 * Usage: SUPABASE_URL=… SUPABASE_SECRET_KEY=… npx tsx scripts/load-import.ts <import.json> <email>
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { currentVersions, dbToRows, TABLE_ORDER } from "../src/lib/data/mapping";
import { emptyDB, type Recipe } from "../src/lib/data/types";

async function main() {
  const [file, email] = process.argv.slice(2);
  const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  const { data: profile, error: pe } = await sb.from("profiles").select("id").eq("email", email).single();
  if (pe || !profile) throw new Error(`Profil nicht gefunden: ${pe?.message}`);
  const userId = profile.id as string;

  const recipes = JSON.parse(readFileSync(file, "utf8")).recipes as Recipe[];
  const { data: existing } = await sb.from("recipes").select("title").eq("user_id", userId);
  const have = new Set((existing ?? []).map((r) => r.title));
  const fresh = recipes.filter((r) => !have.has(r.title));
  console.log(`${recipes.length} Rezepte in Datei, ${recipes.length - fresh.length} bereits vorhanden, ${fresh.length} werden importiert.`);

  const db = emptyDB();
  db.recipes = fresh;
  const rows = dbToRows(db, userId);
  for (const t of TABLE_ORDER) {
    if (!rows[t].length) continue;
    const { error } = await sb.from(t).insert(rows[t] as never);
    if (error) throw new Error(`${t}: ${error.message}`);
    console.log(`  ${t}: ${rows[t].length}`);
  }
  for (const c of currentVersions(db)) {
    const { error } = await sb.from("recipes").update({ current_version_id: c.current_version_id }).eq("id", c.id).eq("user_id", userId);
    if (error) throw new Error(`current_version_id: ${error.message}`);
  }
  console.log("Fertig.");
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
