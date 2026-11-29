/**
 * Attaches the dish photos from the HEDONIST PowerPoint to the imported recipes.
 * Mapping: every image is matched via its slide number to the recipe whose
 * originalPages contain that slide. Images the deck itself labels as
 * AI-generated are stored with that caption and never used as cover.
 * Usage: SUPABASE_URL=… SUPABASE_SECRET_KEY=… npx tsx scripts/load-pptx-photos.ts <unzipped-pptx-dir> <email>
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";

const AI_SLIDES: Record<number, string> = {
  8: "KI-generiertes Anrichtebeispiel (laut Kochbuch)",
  12: "KI-generiertes Anrichtebeispiel (laut Kochbuch)",
  14: "KI-generierte Fotoanleitung im Überblick (laut Kochbuch)",
  15: "KI-generiertes Beispielbild, keine Produktverifizierung (laut Kochbuch)",
};
// Overview slides that are not part of the JSON export, but belong to these recipes.
const EXTRA_SLIDE_RECIPE: Record<number, string> = { 14: "Rinds-Carpaccio nach Art von Nusr-Et", 15: "Internationale Gourmet-Kaltplatte" };

function slideImages(dir: string) {
  const out: { slide: number; files: string[]; text: string[] }[] = [];
  const slides = readdirSync(join(dir, "ppt/slides")).filter((f) => /^slide\d+\.xml$/.test(f));
  for (const f of slides) {
    const n = Number(f.match(/\d+/)![0]);
    const relPath = join(dir, "ppt/slides/_rels", `${f}.rels`);
    if (!existsSync(relPath)) continue;
    const rels = readFileSync(relPath, "utf8");
    const xml = readFileSync(join(dir, "ppt/slides", f), "utf8");
    const map = new Map<string, string>();
    for (const m of rels.matchAll(/<Relationship [^>]*>/g)) {
      const id = /Id="([^"]+)"/.exec(m[0])?.[1];
      const target = /Target="\.\.\/media\/([^"]+)"/.exec(m[0])?.[1];
      if (id && target) map.set(id, target);
    }
    // Keep slide order of appearance.
    const files = [...xml.matchAll(/r:embed="([^"]+)"/g)].map((m) => map.get(m[1])).filter(Boolean) as string[];
    const text = [...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1].replace(/&amp;/g, "&")).filter((t) => t.trim());
    if (files.length) out.push({ slide: n, files: [...new Set(files)], text });
  }
  return out.sort((a, b) => a.slide - b.slide);
}

async function main() {
  const [dir, email] = process.argv.slice(2);
  const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  const { data: profile } = await sb.from("profiles").select("id").eq("email", email).single();
  if (!profile) throw new Error("Profil nicht gefunden");
  const userId = profile.id as string;
  const { data: recipes } = await sb.from("recipes").select("id, title, original_pages, open_fields").eq("user_id", userId);
  const { data: existing } = await sb.from("media").select("entity_id, caption").eq("user_id", userId).eq("entity", "recipe");
  const already = new Set((existing ?? []).map((m) => `${m.entity_id}|${m.caption}`));

  type Row = { id: string; title: string; original_pages: unknown; open_fields: string[] };
  const bySlide = new Map<number, Row>();
  for (const r of recipes ?? []) {
    if (Array.isArray(r.original_pages)) for (const p of r.original_pages as { seite: number }[]) bySlide.set(p.seite, r);
  }
  for (const [s, title] of Object.entries(EXTRA_SLIDE_RECIPE)) {
    const r = (recipes ?? []).find((x) => x.title === title);
    if (r) bySlide.set(Number(s), r);
  }

  const position = new Map<string, number>();
  const hasCover = new Set<string>();
  let uploaded = 0;
  for (const { slide, files, text } of slideImages(dir)) {
    const recipe = bySlide.get(slide);
    if (!recipe) {
      console.log(`  Folie ${slide}: keinem Rezept zugeordnet (${files.join(", ")})`);
      continue;
    }
    const ai = AI_SLIDES[slide];
    for (const [i, file] of files.entries()) {
      const caption = ai ? `${ai}${files.length > 1 ? ` · Schritt ${i + 1}` : ""}` : `Gerichtfoto aus dem HEDONIST-Kochbuch (Folie ${slide})`;
      if (already.has(`${recipe.id}|${caption}`)) continue;
      const ext = file.split(".").pop()!.toLowerCase();
      const path = `${userId}/recipe/${recipe.id}/${randomUUID()}.${ext}`;
      const body = readFileSync(join(dir, "ppt/media", file));
      const { error: up } = await sb.storage.from("media").upload(path, body, { contentType: ext === "png" ? "image/png" : "image/jpeg" });
      if (up) throw new Error(`${file}: ${up.message}`);
      const role = !ai && !hasCover.has(recipe.id) ? "cover" : ai ? "step" : "gallery";
      if (role === "cover") hasCover.add(recipe.id);
      const pos = position.get(recipe.id) ?? 0;
      position.set(recipe.id, pos + 1);
      const { error } = await sb.from("media").insert({ user_id: userId, entity: "recipe", entity_id: recipe.id, role, storage_path: path, caption, position: pos });
      if (error) throw new Error(error.message);
      uploaded++;
      console.log(`  Folie ${slide} → ${recipe.title} (${role}${ai ? ", KI" : ""})`);
    }
    // Keep the overview slide text with the recipe's original pages.
    if (EXTRA_SLIDE_RECIPE[slide]) {
      const pages = Array.isArray(recipe.original_pages) ? (recipe.original_pages as { seite: number }[]) : [];
      if (!pages.some((p) => p.seite === slide)) {
        const next = [...pages, { seite: slide, text }].sort((a, b) => a.seite - b.seite);
        await sb.from("recipes").update({ original_pages: next }).eq("id", recipe.id);
        recipe.original_pages = next;
      }
    }
  }
  // «Foto» is no longer open for recipes that now have a dish photo.
  for (const r of recipes ?? []) {
    if (hasCover.has(r.id) && (r.open_fields as string[]).includes("Foto")) {
      await sb.from("recipes").update({ open_fields: (r.open_fields as string[]).filter((f) => f !== "Foto") }).eq("id", r.id);
    }
  }
  console.log(`${uploaded} Bilder hochgeladen.`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
