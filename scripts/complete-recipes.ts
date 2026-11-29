/**
 * Completes missing recipe data from a reviewed JSON file and releases all
 * recipes. Version-level changes (plating, tips, time, steps) are saved as a
 * NEW version (origin «ai_proposal», shown as KI-Ergänzung); the previous
 * version stays in the history. Recipe-level fields (cuisine, difficulty,
 * status) are updated in place.
 * Usage: SUPABASE_URL=… SUPABASE_SECRET_KEY=… npx tsx scripts/complete-recipes.ts <completions.json> <email>
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { dbToRows, type LoadedRows, rowsToDB, TABLE_ORDER } from "../src/lib/data/mapping";
import { emptyDB, type Recipe } from "../src/lib/data/types";
import { cloneVersion, emptyStep } from "../src/lib/recipes/edit";

type Completion = { cuisine?: string; difficulty?: 1 | 2 | 3 | 4 | 5; plating?: string; tips?: string; totalTimeText?: string; steps?: string[] };
const FIELD_OPEN: Record<string, string[]> = {
  cuisine: ["Küche/Herkunft"],
  difficulty: ["Schwierigkeitsgrad"],
  plating: ["Anrichten"],
  tips: ["Tipps & Varianten"],
  totalTimeText: ["Zubereitungszeit"],
  steps: ["Zubereitungsschritte", "Zubereitungsschritte (im Gesprächsauszug nicht vollständig enthalten)"],
};
const LABEL: Record<string, string> = { cuisine: "Küche", difficulty: "Schwierigkeit", plating: "Anrichten", tips: "Tipps & Varianten", totalTimeText: "Zeit", steps: "Zubereitungsschritte" };

async function main() {
  const [file, email] = process.argv.slice(2);
  const data = JSON.parse(readFileSync(file, "utf8")) as { recipes: Record<string, Completion> };
  const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  const { data: profile } = await sb.from("profiles").select("id").eq("email", email).single();
  if (!profile) throw new Error("Profil nicht gefunden");
  const userId = profile.id as string;

  const entries = await Promise.all(TABLE_ORDER.map(async (t) => [t, (await sb.from(t).select("*").eq("user_id", userId)).data ?? []] as const));
  const db = rowsToDB(Object.fromEntries(entries) as unknown as LoadedRows);
  const today = new Date().toISOString().slice(0, 10).split("-").reverse().join(".");

  for (const recipe of db.recipes) {
    const c = data.recipes[recipe.title] ?? {};
    const fields = Object.keys(c).filter((k) => (c as Record<string, unknown>)[k] !== undefined);
    const current = recipe.versions.find((v) => v.id === recipe.currentVersionId)!;
    const versionFields = fields.filter((f) => ["plating", "tips", "totalTimeText", "steps"].includes(f));
    const removeOpen = new Set(fields.flatMap((f) => FIELD_OPEN[f] ?? []));
    const meta: Recipe = {
      ...recipe,
      status: "final",
      cuisine: c.cuisine ?? recipe.cuisine,
      difficulty: c.difficulty ?? recipe.difficulty,
      openFields: recipe.openFields.filter((f) => !removeOpen.has(f)),
      sources: fields.length ? [...recipe.sources, `Ergänzt durch HEDONIST AI am ${today}: ${fields.map((f) => LABEL[f]).join(", ")}`] : recipe.sources,
      updatedAt: new Date().toISOString(),
    };

    let currentVersionId = recipe.currentVersionId;
    if (versionFields.length) {
      const next = cloneVersion(current, {
        versionNumber: Math.max(...recipe.versions.map((v) => v.versionNumber)) + 1,
        origin: "ai_proposal",
        state: "active",
        parentVersionId: current.id,
        changeSummary: `KI-Ergänzung fehlender Angaben (${versionFields.map((f) => LABEL[f]).join(", ")}) auf Wunsch fertiggestellt`,
      });
      if (c.plating) next.plating = c.plating;
      if (c.tips) next.tips = c.tips;
      if (c.totalTimeText) next.totalTimeText = c.totalTimeText;
      if (c.steps) next.components[0].steps = [...next.components[0].steps, ...c.steps.map((s) => emptyStep(s))];
      const tmp = emptyDB();
      tmp.recipes = [{ ...meta, versions: [next] }];
      const rows = dbToRows(tmp, userId);
      const { error: e1 } = await sb.from("recipe_versions").update({ state: "superseded" }).eq("recipe_id", recipe.id).eq("state", "active");
      if (e1) throw new Error(e1.message);
      for (const t of TABLE_ORDER) {
        if (t === "recipes" || !rows[t].length) continue;
        const { error } = await sb.from(t).insert(rows[t] as never);
        if (error) throw new Error(`${recipe.title} / ${t}: ${error.message}`);
      }
      currentVersionId = next.id;
    }
    const tmp = emptyDB();
    tmp.recipes = [{ ...meta, versions: [] }];
    const row = dbToRows(tmp, userId).recipes[0] as Record<string, unknown>;
    delete row.id;
    delete row.user_id;
    delete row.created_at;
    row.current_version_id = currentVersionId;
    const { error } = await sb.from("recipes").update(row).eq("id", recipe.id);
    if (error) throw new Error(`${recipe.title}: ${error.message}`);
    console.log(`  ${recipe.title}: ${fields.length ? fields.map((f) => LABEL[f]).join(", ") : "–"}${versionFields.length ? " (neue Version)" : ""} → Freigegeben`);
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
