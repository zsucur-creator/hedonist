"use client";

import { ArrowDown, ArrowLeft, ArrowUp, ClipboardPaste, Plus, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input } from "@/components/ui/field";
import { EmptyHint } from "@/components/ui/section";
import { useDB, useStoreState } from "@/lib/data/hooks";
import { store } from "@/lib/data/store";
import type { ComponentKind, Ingredient, Recipe, RecipeStatus, RecipeVersion } from "@/lib/data/types";
import { COMPONENT_KIND, RECIPE_STATUS } from "@/lib/labels";
import { CATEGORIES } from "@/lib/modules";
import { cloneVersion, emptyComponent, emptyStep, newRecipe, parseIngredientLine, UNIT_OPTIONS } from "@/lib/recipes/edit";
import { currentVersion } from "@/lib/recipes/shopping";
import { newId } from "@/lib/utils";

const area = "w-full rounded-md border border-line-strong bg-surface p-3 text-[14.5px] leading-relaxed focus-visible:border-foreground focus-visible:outline-none";
const small = "h-10 rounded-md border border-line-strong bg-surface px-2.5 text-[14px] focus-visible:border-foreground focus-visible:outline-none";

function Block({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <section className="grid gap-6 border-t border-line py-10 md:grid-cols-[220px_1fr] md:gap-10">
      <div>
        <h2 className="display text-2xl">{title}</h2>
        {intro && <p className="mt-2 text-[13px] leading-relaxed text-muted">{intro}</p>}
      </div>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </section>
  );
}

const num = (v: string) => (v.trim() === "" ? undefined : Number(v.replace(",", ".")));
const txt = (v: string) => (v.trim() === "" ? undefined : v);

export function RecipeEditor() {
  const params = useSearchParams();
  const id = params.get("id");
  const db = useDB();
  const { phase } = useStoreState();
  const existing = id ? db.recipes.find((r) => r.id === id) : undefined;

  if (id && !existing) {
    return phase === "ready" ? <EmptyHint>Rezept nicht gefunden.</EmptyHint> : <p className="eyebrow animate-pulse">Wird geladen …</p>;
  }
  return <EditorForm key={existing?.id ?? "new"} existing={existing} />;
}

function EditorForm({ existing }: { existing?: Recipe }) {
  const router = useRouter();
  const { busy } = useStoreState();
  const [recipe, setRecipe] = useState<Recipe>(() => (existing ? structuredClone(existing) : newRecipe()));
  const [version, setVersion] = useState<RecipeVersion>(() => {
    if (!existing) return recipe.versions[0];
    return structuredClone(currentVersion(existing)!);
  });
  const [summary, setSummary] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [paste, setPaste] = useState<{ comp: string; text: string } | null>(null);

  const setR = (p: Partial<Recipe>) => setRecipe((r) => ({ ...r, ...p }));
  const setV = (p: Partial<RecipeVersion>) => setVersion((v) => ({ ...v, ...p }));
  const setComp = (cid: string, fn: (c: RecipeVersion["components"][number]) => RecipeVersion["components"][number]) =>
    setVersion((v) => ({ ...v, components: v.components.map((c) => (c.id === cid ? fn(c) : c)) }));
  const setIng = (cid: string, iid: string, p: Partial<Ingredient>) =>
    setComp(cid, (c) => ({ ...c, ingredients: c.ingredients.map((i) => (i.id === iid ? { ...i, ...p } : i)) }));
  const move = <T,>(list: T[], i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= list.length) return list;
    const copy = [...list];
    [copy[i], copy[j]] = [copy[j], copy[i]];
    return copy;
  };

  async function save() {
    setError(null);
    if (!recipe.title.trim()) return setError("Bitte einen Titel eingeben.");
    if (!version.servings || version.servings < 1) return setError("Bitte die Originalportionen angeben.");
    const now = new Date().toISOString();
    // Drop empty rows.
    const cleaned: RecipeVersion = {
      ...version,
      components: version.components
        .map((c) => ({ ...c, ingredients: c.ingredients.filter((i) => i.name.trim()), steps: c.steps.filter((s) => s.title.trim()) }))
        .filter((c) => c.ingredients.length || c.steps.length || version.components.length === 1),
    };
    try {
      if (!existing) {
        const r: Recipe = { ...recipe, title: recipe.title.trim(), versions: [{ ...cleaned, createdAt: now }], currentVersionId: cleaned.id, createdAt: now, updatedAt: now };
        await store.createRecipe(r);
        router.replace(`/recipes/${r.id}`);
        return;
      }
      const before = currentVersion(existing)!;
      const contentChanged = JSON.stringify({ ...before, changeSummary: null, createdAt: null }) !== JSON.stringify({ ...cleaned, changeSummary: null, createdAt: null });
      if (contentChanged) {
        const next = cloneVersion(cleaned, {
          versionNumber: Math.max(...existing.versions.map((v) => v.versionNumber)) + 1,
          state: "active",
          origin: "manual",
          parentVersionId: before.id,
          changeSummary: summary.trim() || "Bearbeitet",
        });
        await store.saveVersion({ ...recipe, title: recipe.title.trim(), updatedAt: now }, next);
      } else {
        await store.patchRecipe({ ...recipe, title: recipe.title.trim(), updatedAt: now });
      }
      router.replace(`/recipes/${existing.id}`);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="animate-fade-up pb-24">
      <Link href={existing ? `/recipes/${existing.id}` : "/recipes"} className="mb-6 inline-flex items-center gap-1.5 text-[13px] text-accent-ink hover:underline">
        <ArrowLeft className="size-3.5" /> {existing ? "Zurück zum Rezept" : "Kochbuch"}
      </Link>
      <p className="eyebrow">{existing ? `Bearbeiten · Version ${currentVersion(existing)!.versionNumber}` : "Neues Rezept"}</p>
      <h1 className="display mt-2 text-[2.6rem] md:text-6xl">{recipe.title || "Ohne Titel"}</h1>
      {existing && (
        <p className="mt-3 max-w-xl text-[13.5px] text-muted">
          Änderungen an Zutaten, Schritten oder Texten werden als neue Version gespeichert. Die bisherige Fassung bleibt in der Versionshistorie erhalten.
        </p>
      )}

      <Block title="Grunddaten">
        <Field label="Titel">
          <Input value={recipe.title} onChange={(e) => setR({ title: e.target.value })} required />
        </Field>
        <Field label="Originaltitel">
          <Input value={recipe.originalTitle ?? ""} onChange={(e) => setR({ originalTitle: txt(e.target.value) })} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Kategorie (Menü)">
            <select value={recipe.category ?? ""} onChange={(e) => setR({ category: txt(e.target.value) })} className={small}>
              <option value="">– offen –</option>
              {[...new Set([...(recipe.category && !CATEGORIES.includes(recipe.category as never) ? [recipe.category] : []), ...CATEGORIES])].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Unterkategorie" hint="Nur zur Information, z. B. Hauptgang, Bruschetta, Apéro">
            <Input value={recipe.subcategory ?? ""} onChange={(e) => setR({ subcategory: txt(e.target.value) })} />
          </Field>
          <Field label="Küche / Herkunft">
            <Input value={recipe.cuisine ?? ""} onChange={(e) => setR({ cuisine: txt(e.target.value) })} />
          </Field>
          <Field label="Status">
            <select value={recipe.status} onChange={(e) => setR({ status: e.target.value as RecipeStatus })} className={small}>
              {(Object.keys(RECIPE_STATUS) as RecipeStatus[]).map((s) => (
                <option key={s} value={s}>
                  {RECIPE_STATUS[s]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Kollektionen" hint="Mit Komma trennen, z. B. Le Nove Bruschette">
            <Input value={recipe.collections.join(", ")} onChange={(e) => setR({ collections: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} />
          </Field>
          <Field label="Schlagwörter" hint="Mit Komma trennen">
            <Input value={recipe.tags.join(", ")} onChange={(e) => setR({ tags: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} />
          </Field>
          <Field label="Schwierigkeit (1–5)">
            <select value={recipe.difficulty ?? ""} onChange={(e) => setR({ difficulty: e.target.value ? (Number(e.target.value) as Recipe["difficulty"]) : undefined })} className={small}>
              <option value="">– offen –</option>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Beschreibung">
          <textarea rows={3} value={recipe.description ?? ""} onChange={(e) => setR({ description: txt(e.target.value) })} className={area} />
        </Field>
      </Block>

      <Block title="Portionen & Zeit" intro="Die Originalportionen sind die Basis für die Mengenumrechnung.">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Originalportionen">
            <Input type="number" min={1} value={version.servings} onChange={(e) => setV({ servings: Number(e.target.value) })} />
          </Field>
          <Field label="Einheit">
            <select value={recipe.servingsUnit} onChange={(e) => setR({ servingsUnit: e.target.value as Recipe["servingsUnit"] })} className={small}>
              <option value="persons">Personen</option>
              <option value="pieces">Stück</option>
            </select>
          </Field>
          <Field label="Stück-Bezeichnung" hint="z. B. Bruschettas">
            <Input value={recipe.servingsLabel ?? ""} disabled={recipe.servingsUnit !== "pieces"} onChange={(e) => setR({ servingsLabel: txt(e.target.value) })} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Zeitangabe (Text)">
            <Input value={version.totalTimeText ?? ""} onChange={(e) => setV({ totalTimeText: txt(e.target.value) })} placeholder="ca. 40 Minuten" />
          </Field>
          <Field label="Zubereitung (min)">
            <Input type="number" min={0} value={version.prepMinutes ?? ""} onChange={(e) => setV({ prepMinutes: num(e.target.value) })} />
          </Field>
          <Field label="Kochzeit (min)">
            <Input type="number" min={0} value={version.cookMinutes ?? ""} onChange={(e) => setV({ cookMinutes: num(e.target.value) })} />
          </Field>
          <Field label="Ruhezeit (min)">
            <Input type="number" min={0} value={version.restMinutes ?? ""} onChange={(e) => setV({ restMinutes: num(e.target.value) })} />
          </Field>
        </div>
      </Block>

      <Block title="Zutaten & Schritte" intro="Gruppiere nach Komponenten (Sauce, Püree, Garnitur …). Mengenbereiche wie 100–150 ml sind möglich.">
        {version.components.map((c, ci) => (
          <div key={c.id} className="rounded-lg border border-line bg-surface p-4 md:p-5">
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Komponente">
                <Input value={c.name} onChange={(e) => setComp(c.id, (x) => ({ ...x, name: e.target.value }))} className="min-w-[14rem]" />
              </Field>
              <Field label="Art">
                <select value={c.kind} onChange={(e) => setComp(c.id, (x) => ({ ...x, kind: e.target.value as ComponentKind }))} className={small}>
                  {(Object.keys(COMPONENT_KIND) as ComponentKind[]).map((k) => (
                    <option key={k} value={k}>
                      {COMPONENT_KIND[k]}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="ml-auto flex gap-1">
                <Button type="button" size="icon" variant="ghost" aria-label="Nach oben" onClick={() => setV({ components: move(version.components, ci, -1) })}>
                  <ArrowUp />
                </Button>
                <Button type="button" size="icon" variant="ghost" aria-label="Nach unten" onClick={() => setV({ components: move(version.components, ci, 1) })}>
                  <ArrowDown />
                </Button>
                {version.components.length > 1 && (
                  <Button type="button" size="icon" variant="ghost" aria-label="Komponente entfernen" onClick={() => window.confirm(`Komponente «${c.name}» entfernen?`) && setV({ components: version.components.filter((x) => x.id !== c.id) })}>
                    <Trash2 />
                  </Button>
                )}
              </div>
            </div>

            <p className="eyebrow mb-2 mt-5">Zutaten</p>
            <div className="flex flex-col gap-2">
              {c.ingredients.map((i, ii) => (
                <div key={i.id} className="grid grid-cols-[4.5rem_4.5rem_5.5rem_1fr_auto] items-center gap-1.5 max-sm:grid-cols-[4rem_4rem_1fr] max-sm:gap-y-1">
                  <input aria-label="Menge" inputMode="decimal" className={small} value={i.quantity ?? ""} onChange={(e) => setIng(c.id, i.id, { quantity: num(e.target.value), scalable: e.target.value.trim() !== "" && i.unit !== "Prise" })} placeholder="Menge" />
                  <input aria-label="bis" inputMode="decimal" className={small} value={i.quantityMax ?? ""} onChange={(e) => setIng(c.id, i.id, { quantityMax: num(e.target.value) })} placeholder="bis" />
                  <select aria-label="Einheit" className={small} value={i.unit ?? ""} onChange={(e) => setIng(c.id, i.id, { unit: txt(e.target.value), scalable: e.target.value !== "Prise" && i.quantity !== undefined })}>
                    {[...new Set([...(i.unit && !UNIT_OPTIONS.includes(i.unit) ? [i.unit] : []), ...UNIT_OPTIONS])].map((u) => (
                      <option key={u} value={u}>
                        {u || "–"}
                      </option>
                    ))}
                  </select>
                  <input aria-label="Zutat" className={`${small} max-sm:col-span-3`} value={i.name} onChange={(e) => setIng(c.id, i.id, { name: e.target.value })} placeholder="Zutat" />
                  <div className="flex items-center gap-0.5 max-sm:col-span-3">
                    <input aria-label="Vorbereitung" className={`${small} w-36 max-sm:flex-1`} value={i.preparation ?? ""} onChange={(e) => setIng(c.id, i.id, { preparation: txt(e.target.value) })} placeholder="z. B. fein gehackt" />
                    <label className="ml-1 flex items-center gap-1 text-[12px] text-muted" title="Optional">
                      <input type="checkbox" checked={!!i.isOptional} onChange={(e) => setIng(c.id, i.id, { isOptional: e.target.checked || undefined })} /> opt.
                    </label>
                    <Button type="button" size="icon" variant="ghost" aria-label="Nach oben" onClick={() => setComp(c.id, (x) => ({ ...x, ingredients: move(x.ingredients, ii, -1) }))}>
                      <ArrowUp />
                    </Button>
                    <Button type="button" size="icon" variant="ghost" aria-label="Zutat entfernen" onClick={() => setComp(c.id, (x) => ({ ...x, ingredients: x.ingredients.filter((y) => y.id !== i.id) }))}>
                      <Trash2 />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setComp(c.id, (x) => ({ ...x, ingredients: [...x.ingredients, { id: newId(), name: "", scalable: true, alternatives: [] }] }))}>
                <Plus /> Zutat
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setPaste({ comp: c.id, text: "" })}>
                <ClipboardPaste /> Als Text einfügen
              </Button>
            </div>
            {paste?.comp === c.id && (
              <div className="mt-3 flex flex-col gap-2">
                <textarea rows={6} className={area} value={paste.text} onChange={(e) => setPaste({ comp: c.id, text: e.target.value })} placeholder={"Eine Zutat pro Zeile, z. B.\n300 g Spaghetti\n100–150 ml Pastawasser\nSalz und Pfeffer"} autoFocus />
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      const lines = paste.text.split("\n").flatMap((l) => l.split(/\s+·\s+/)).map((l) => l.trim()).filter(Boolean);
                      setComp(c.id, (x) => ({ ...x, ingredients: [...x.ingredients.filter((y) => y.name.trim()), ...lines.map(parseIngredientLine)] }));
                      setPaste(null);
                    }}
                  >
                    Übernehmen
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setPaste(null)}>
                    Abbrechen
                  </Button>
                </div>
              </div>
            )}

            <p className="eyebrow mb-2 mt-6">Zubereitungsschritte</p>
            <ol className="flex flex-col gap-2">
              {c.steps.map((s, si) => (
                <li key={s.id} className="flex gap-2">
                  <span className="display w-7 shrink-0 pt-2 text-right text-xl text-gold">{si + 1}</span>
                  <textarea rows={2} className={area} value={s.title} onChange={(e) => setComp(c.id, (x) => ({ ...x, steps: x.steps.map((y) => (y.id === s.id ? { ...y, title: e.target.value } : y)) }))} />
                  <div className="flex flex-col">
                    <Button type="button" size="icon" variant="ghost" aria-label="Nach oben" onClick={() => setComp(c.id, (x) => ({ ...x, steps: move(x.steps, si, -1) }))}>
                      <ArrowUp />
                    </Button>
                    <Button type="button" size="icon" variant="ghost" aria-label="Schritt entfernen" onClick={() => setComp(c.id, (x) => ({ ...x, steps: x.steps.filter((y) => y.id !== s.id) }))}>
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              ))}
            </ol>
            <Button type="button" size="sm" variant="outline" className="mt-3" onClick={() => setComp(c.id, (x) => ({ ...x, steps: [...x.steps, emptyStep()] }))}>
              <Plus /> Schritt
            </Button>
          </div>
        ))}
        <Button type="button" variant="outline" className="self-start" onClick={() => setV({ components: [...version.components, emptyComponent("Neue Komponente")] })}>
          <Plus /> Komponente hinzufügen
        </Button>
      </Block>

      <Block title="Anrichten, Tipps & Wein">
        {(
          [
            ["plating", "Anrichten & Garnieren"],
            ["tips", "Tipps & Varianten"],
            ["winePairing", "Passende Weine / Getränke"],
            ["makeAhead", "Vorbereitung & Vorkochen"],
            ["storage", "Haltbarkeit"],
            ["freezing", "Einfrieren & Vakuumieren"],
          ] as const
        ).map(([k, label]) => (
          <Field key={k} label={label}>
            <textarea rows={3} className={area} value={version[k] ?? ""} onChange={(e) => setV({ [k]: txt(e.target.value) })} />
          </Field>
        ))}
      </Block>

      <Block title="Herkunft & Erinnerung" intro="Restaurantgerichte, die nach Fotos und Geschmack rekonstruiert wurden, bitte als Rekonstruktion kennzeichnen.">
        <label className="flex items-center gap-2 text-[14.5px]">
          <input type="checkbox" checked={recipe.isReconstruction} onChange={(e) => setR({ isReconstruction: e.target.checked })} className="size-4" />
          Rekonstruktion (kein bestätigtes Originalrezept)
        </label>
        {recipe.isReconstruction && (
          <Field label="Hinweis zur Rekonstruktion">
            <Input value={recipe.reconstructionNote ?? ""} onChange={(e) => setR({ reconstructionNote: txt(e.target.value) })} />
          </Field>
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Restaurant">
            <Input value={recipe.restaurantName ?? ""} onChange={(e) => setR({ restaurantName: txt(e.target.value) })} />
          </Field>
          <Field label="Ort">
            <Input value={recipe.place ?? ""} onChange={(e) => setR({ place: txt(e.target.value) })} />
          </Field>
          <Field label="Datum">
            <Input type="date" value={recipe.memoryDate ?? ""} onChange={(e) => setR({ memoryDate: txt(e.target.value) })} />
          </Field>
        </div>
        <Field label="Persönliche Erinnerungen">
          <textarea rows={3} className={area} value={recipe.memories ?? ""} onChange={(e) => setR({ memories: txt(e.target.value) })} />
        </Field>
        <Field label="Quellen" hint="Eine pro Zeile">
          <textarea rows={2} className={area} value={recipe.sources.join("\n")} onChange={(e) => setR({ sources: e.target.value.split("\n").map((x) => x.trim()).filter(Boolean) })} />
        </Field>
        {recipe.openFields.length > 0 && (
          <div>
            <p className="mb-2 text-[13px] font-medium">Offene Angaben</p>
            <div className="flex flex-wrap gap-1.5">
              {recipe.openFields.map((f) => (
                <button key={f} type="button" title="Als erledigt entfernen" onClick={() => setR({ openFields: recipe.openFields.filter((x) => x !== f) })}>
                  <Badge tone="outline">{f} ✕</Badge>
                </button>
              ))}
            </div>
          </div>
        )}
      </Block>

      <div className="sticky bottom-20 z-20 -mx-2 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-background/95 p-3 shadow-sm backdrop-blur lg:bottom-4">
        {existing && (
          <Input value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Was wurde geändert? (optional)" className="h-10 min-w-[12rem] flex-1" />
        )}
        {error && <FormMessage>{error}</FormMessage>}
        <Button onClick={() => void save()} disabled={busy} className="ml-auto">
          <Save /> {busy ? "Wird gespeichert …" : existing ? "Speichern" : "Rezept anlegen"}
        </Button>
      </div>
    </div>
  );
}
