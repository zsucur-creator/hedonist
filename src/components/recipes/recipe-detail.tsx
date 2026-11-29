"use client";

import {
  ArrowLeft,
  Check,
  Copy,
  Flame,
  History,
  ImagePlus,
  Minus,
  Pencil,
  Plus,
  Printer,
  ShoppingBasket,
  Star,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { ImproveRecipe } from "@/components/ai/improve-recipe";
import { Badge } from "@/components/ui/badge";
import { recipeToText, useProvideKiContext } from "@/lib/ai/context";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyHint } from "@/components/ui/section";
import { useSession } from "@/lib/auth/session";
import { useDB, useMedia, useStoreState } from "@/lib/data/hooks";
import { useRecipeWines, useWines } from "@/lib/data/lists";
import { store } from "@/lib/data/store";
import type { Recipe, RecipeStatus, RecipeVersion } from "@/lib/data/types";
import { formatDate, formatDateTime } from "@/lib/format";
import { COMPONENT_KIND, RECIPE_STATUS } from "@/lib/labels";
import { duplicateRecipe } from "@/lib/recipes/edit";
import { scaleFactor, scaleIngredient } from "@/lib/recipes/scale";
import { addToShopping } from "@/lib/recipes/shopping-actions";
import { currentVersion } from "@/lib/recipes/shopping";
import { cn } from "@/lib/utils";
import { FavoriteButton, servingsText } from "./recipe-card";
import { coverFor, RecipePhoto } from "./recipe-photo";

const ORIGIN_LABEL: Record<RecipeVersion["origin"], string> = {
  manual: "Bearbeitet",
  ai_proposal: "Vorschlag",
  import: "Import",
  cooking_feedback: "Nach dem Kochen",
  duplicate: "Duplikat",
};

/** Checkbox state survives reloads during cooking (per device). */
function useChecklist(key: string) {
  const [checked, setChecked] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(sessionStorage.getItem(key) ?? "[]") as string[]);
    } catch {
      return new Set();
    }
  });
  const toggle = (id: string) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        sessionStorage.setItem(key, JSON.stringify([...next]));
      } catch {}
      return next;
    });
  const reset = () => {
    setChecked(new Set());
    try {
      sessionStorage.removeItem(key);
    } catch {}
  };
  return { checked, toggle, reset };
}

function Section({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("border-t border-line pt-6", className)}>
      <h2 className="eyebrow mb-3">{title}</h2>
      <div className="text-[15px] leading-relaxed">{children}</div>
    </section>
  );
}

function Prose({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-2.5">
      {text.split(/\n{2,}|\n(?=•)|\n/).map((p, i) => (
        <p key={i}>{p.replace(/^•\s*/, "")}</p>
      ))}
    </div>
  );
}

export function ServingsStepper({ value, onChange, recipe }: { value: number; onChange: (n: number) => void; recipe: Recipe }) {
  return (
    <div className="inline-flex items-center rounded-full border border-line-strong">
      <button type="button" onClick={() => onChange(Math.max(1, value - 1))} className="inline-flex size-10 items-center justify-center" aria-label="Weniger">
        <Minus className="size-4" />
      </button>
      <span className="min-w-[7.5rem] text-center text-[14px] tabular" aria-live="polite">
        {servingsText(recipe, value)}
      </span>
      <button type="button" onClick={() => onChange(Math.min(500, value + 1))} className="inline-flex size-10 items-center justify-center" aria-label="Mehr">
        <Plus className="size-4" />
      </button>
    </div>
  );
}

function Stars({ value, onChange }: { value?: number; onChange: (n: number | undefined) => void }) {
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label="Persönliche Bewertung">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} von 5`}
          onClick={() => onChange(value === n ? undefined : n)}
          className="p-0.5"
        >
          <Star className={cn("size-6", (value ?? 0) >= n ? "fill-gold text-gold" : "text-line-strong")} strokeWidth={1.4} />
        </button>
      ))}
    </div>
  );
}

function OriginalText({ pages }: { pages: unknown }) {
  if (!pages) return null;
  const list = Array.isArray(pages) ? (pages as { seite?: number; text?: string[] }[]) : null;
  return (
    <details className="group border-t border-line pt-6">
      <summary className="eyebrow cursor-pointer list-none">
        <span className="group-open:hidden">▸</span>
        <span className="hidden group-open:inline">▾</span> Originaltext der Quelle
      </summary>
      <div className="mt-4 flex flex-col gap-4 text-[13px] leading-relaxed text-muted">
        {list
          ? list.map((p, i) => (
              <div key={i} className="rounded-md bg-sunken p-4">
                {p.seite !== undefined && <p className="eyebrow mb-2">Folie {p.seite}</p>}
                {(p.text ?? []).map((t, j) => (
                  <p key={j} className="whitespace-pre-wrap">
                    {t}
                  </p>
                ))}
              </div>
            ))
          : <pre className="whitespace-pre-wrap rounded-md bg-sunken p-4 font-sans">{JSON.stringify(pages, null, 2)}</pre>}
      </div>
    </details>
  );
}

export function RecipeDetail() {
  const { id } = useParams<{ id: string }>();
  const db = useDB();
  const media = useMedia();
  const { phase, busy } = useStoreState();
  const session = useSession();
  const router = useRouter();
  const recipe = db.recipes.find((r) => r.id === id);

  if (!recipe) {
    return phase === "ready" ? (
      <EmptyHint action={<ButtonLink href="/recipes" variant="outline">Zum Kochbuch</ButtonLink>}>Dieses Rezept wurde nicht gefunden.</EmptyHint>
    ) : (
      <p className="eyebrow animate-pulse">Rezept wird geladen …</p>
    );
  }
  return <RecipeView key={recipe.id} recipe={recipe} media={media} busy={busy} userId={session.status === "signedIn" ? session.userId : null} router={router} />;
}

function RecipeView({
  recipe,
  media,
  busy,
  userId,
  router,
}: {
  recipe: Recipe;
  media: ReturnType<typeof useMedia>;
  busy: boolean;
  userId: string | null;
  router: ReturnType<typeof useRouter>;
}) {
  const version = currentVersion(recipe)!;
  const [servings, setServings] = useState(version.servings);
  const factor = scaleFactor(version.servings, servings);
  const ingredients = useChecklist(`hedonist:ing:${recipe.id}`);
  const steps = useChecklist(`hedonist:step:${recipe.id}`);
  const [notes, setNotes] = useState(recipe.personalNotes ?? "");
  const [notice, setNotice] = useState<string | null>(null);
  const [stockServings, setStockServings] = useState(version.stockBatch?.servings ?? 12);
  const fileInput = useRef<HTMLInputElement>(null);

  const allWines = useWines();
  const wineLinks = useRecipeWines();
  const myWines = wineLinks.filter((l) => l.recipe_id === recipe.id).map((l) => allWines.find((w) => w.id === l.wine_id)).filter((w) => !!w);
  useProvideKiContext({
    label: `Rezept: ${recipe.title}`,
    text: recipeToText(recipe, version, servings),
    prompts: ["Welcher Wein aus meinem Keller passt dazu?", "Was passt als Beilage oder Vorspeise?", "Was kann ich am Vortag vorbereiten?", `Wie mache ich das für ${servings * 2} Personen?`],
  });
  const photos = media.filter((m) => m.entity === "recipe" && m.entityId === recipe.id);
  const cover = coverFor(media, recipe.id);
  const [shownId, setShownId] = useState<string | null>(null);
  const shown = photos.find((p) => p.id === shownId) ?? cover;
  const stepList = version.components.flatMap((c) => c.steps.map((s) => ({ ...s, component: c.name })));
  const versions = [...recipe.versions].sort((a, b) => b.versionNumber - a.versionNumber);
  const openFields = useMemo(
    () => recipe.openFields.filter((f) => !(f === "Foto" && photos.length > 0)),
    [recipe.openFields, photos.length],
  );

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(t);
  }, [notice]);

  async function patch(p: Partial<Recipe>, msg?: string) {
    try {
      await store.patchRecipe({ ...recipe, ...p });
      if (msg) setNotice(msg);
    } catch (e) {
      setNotice(`Fehler: ${(e as Error).message}`);
    }
  }

  const metaItems = [
    recipe.category && ["Kategorie", [recipe.category, recipe.subcategory].filter(Boolean).join(" · ")],
    ["Küche / Herkunft", recipe.cuisine ?? "offen"],
    ["Zeit", version.totalTimeText ?? "offen"],
    ["Originalportionen", servingsText(recipe, version.servings)],
    ["Schwierigkeit", recipe.difficulty ? "●".repeat(recipe.difficulty) + "○".repeat(5 - recipe.difficulty) : "offen"],
  ].filter(Boolean) as [string, string][];

  return (
    <article className="animate-fade-up print:text-black">
      <div className="mb-6 flex items-center justify-between gap-3 print:hidden">
        <Link href="/recipes" className="inline-flex items-center gap-1.5 text-[13px] text-accent-ink hover:underline">
          <ArrowLeft className="size-3.5" /> Kochbuch
        </Link>
        {notice && (
          <p role="status" className="rounded-md bg-accent-soft px-3 py-1.5 text-[13px] text-accent-ink">
            {notice}
          </p>
        )}
      </div>

      {/* Hero */}
      <header className="grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
        <div className="flex flex-col gap-3">
          <figure>
            <div className="relative overflow-hidden rounded-lg">
              <RecipePhoto key={shown?.id} item={shown} alt={shown?.caption ?? recipe.title} eager className="aspect-[4/3] lg:aspect-[5/4]" label="Originalfoto offen" />
            </div>
            {shown?.caption && <figcaption className="mt-1.5 text-[12px] text-muted">{shown.caption}</figcaption>}
          </figure>
          {photos.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1 print:hidden">
              {photos.map((p) => (
                <div key={p.id} className="group relative shrink-0">
                  <button type="button" onClick={() => setShownId(p.id)} title={p.caption} aria-label={p.caption ?? "Foto anzeigen"} className="block">
                    <RecipePhoto item={p} alt="" eager className={cn("size-20 rounded-md", p.id === shown?.id && "ring-2 ring-gold")} />
                  </button>
                  <div className="absolute inset-x-0 bottom-0 flex justify-between gap-1 p-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                    {p.id !== cover?.id && (
                      <button type="button" title="Als Titelbild" onClick={() => void store.setCover(p.id, recipe.id)} className="rounded bg-background/90 p-1">
                        <Star className="size-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      title="Foto löschen"
                      onClick={() => window.confirm("Dieses Foto löschen?") && void store.deletePhoto(p)}
                      className="ml-auto rounded bg-background/90 p-1 text-danger"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="print:hidden">
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                const files = [...(e.target.files ?? [])];
                e.target.value = "";
                if (files.length) void store.uploadPhotos(files, recipe.id, !cover).then(() => setNotice("Foto gespeichert."), (err: Error) => setNotice(`Fehler: ${err.message}`));
              }}
            />
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => fileInput.current?.click()}>
              <ImagePlus /> {busy ? "Wird hochgeladen …" : photos.length ? "Weitere Fotos hinzufügen" : "Originalfoto hinzufügen"}
            </Button>
          </div>
        </div>

        <div className="flex flex-col">
          <div className="flex items-start justify-between gap-3">
            <p className="eyebrow">{[recipe.category, recipe.cuisine].filter(Boolean).join(" · ") || "Kochbuch"}</p>
            <FavoriteButton recipe={recipe} className="-mr-2 -mt-2 print:hidden" />
          </div>
          <h1 className="display mt-2 text-[2.5rem] md:text-[3.4rem]">{recipe.title}</h1>
          {recipe.originalTitle && <p className="mt-2 font-serif text-xl italic text-muted">{recipe.originalTitle}</p>}

          <div className="mt-4 flex flex-wrap gap-1.5">
            <Badge tone={recipe.status === "final" ? "accent" : "neutral"}>{RECIPE_STATUS[recipe.status]}</Badge>
            {recipe.isReconstruction && <Badge tone="gold">Rekonstruktion</Badge>}
            {recipe.collections.map((c) => (
              <Link key={c} href={`/recipes?coll=${encodeURIComponent(c)}`}>
                <Badge tone="outline">{c}</Badge>
              </Link>
            ))}
            {recipe.tags.map((t) => (
              <Badge key={t} tone="neutral">
                {t}
              </Badge>
            ))}
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-3 border-y border-line py-4 text-[13.5px]">
            {metaItems.map(([k, v]) => (
              <div key={k}>
                <dt className="text-[11.5px] text-muted">{k}</dt>
                <dd className={cn("mt-0.5", v === "offen" && "italic text-muted")}>{v}</dd>
              </div>
            ))}
          </dl>

          {recipe.isReconstruction && (
            <p className="mt-5 flex gap-2.5 rounded-md border border-gold/60 bg-gold-soft/40 px-4 py-3 text-[13.5px] leading-relaxed">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" strokeWidth={1.6} />
              <span>
                <strong className="font-medium">Rekonstruktion</strong>
                {recipe.restaurantName && ` nach ${recipe.restaurantName}${recipe.place ? `, ${recipe.place}` : ""}`}.{" "}
                {recipe.reconstructionNote ?? "Kein bestätigtes Originalrezept."}
              </span>
            </p>
          )}

          <div className="mt-6 flex flex-wrap gap-2 print:hidden">
            <ButtonLink href={`/recipes/${recipe.id}/cook?servings=${servings}`}>
              <Flame /> Kochmodus
            </ButtonLink>
            <Button
              variant="outline"
              disabled={!userId}
              onClick={() =>
                userId &&
                void addToShopping([{ recipe, servings }], userId).then(
                  (n) => setNotice(`${n} Zutaten für ${servingsText(recipe, servings)} auf die Einkaufsliste gesetzt.`),
                  (e: Error) => setNotice(`Fehler: ${e.message}`),
                )
              }
            >
              <ShoppingBasket /> Einkaufsliste
            </Button>
            <ButtonLink href={`/recipes/edit?id=${recipe.id}`} variant="outline">
              <Pencil /> Bearbeiten
            </ButtonLink>
            <ImproveRecipe recipe={recipe} version={version} onDone={setNotice} />
          </div>
          <div className="mt-2 flex flex-wrap gap-1 print:hidden">
            <Button variant="ghost" size="sm" onClick={() => window.print()}>
              <Printer /> Drucken / PDF
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                const copy = duplicateRecipe(recipe, version);
                void store.createRecipe(copy).then(() => router.push(`/recipes/${copy.id}`));
              }}
            >
              <Copy /> Duplizieren
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-danger"
              disabled={busy}
              onClick={() => {
                if (window.confirm(`«${recipe.title}» mit allen Versionen und Fotos endgültig löschen?`)) {
                  void store.deleteRecipe(recipe.id).then(() => router.replace("/recipes"));
                }
              }}
            >
              <Trash2 /> Löschen
            </Button>
          </div>
        </div>
      </header>

      {/* Ingredients & steps */}
      <div className="mt-14 grid gap-12 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:gap-16">
        <aside className="lg:sticky lg:top-8 lg:self-start">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="display text-3xl">Zutaten</h2>
            <div className="print:hidden">
              <ServingsStepper value={servings} onChange={setServings} recipe={recipe} />
            </div>
          </div>
          {factor !== 1 && (
            <p className="mb-4 text-[12.5px] text-muted print:hidden">
              Umgerechnet von {servingsText(recipe, version.servings)}.{" "}
              <button type="button" className="text-accent-ink underline" onClick={() => setServings(version.servings)}>
                Original
              </button>
            </p>
          )}
          <div className="flex flex-col gap-6">
            {version.components.map((c) => (
              <div key={c.id}>
                {version.components.length > 1 && (
                  <p className="eyebrow mb-2">
                    {c.name}
                    {c.kind !== "main" && c.kind !== "other" && c.name.toLowerCase() !== COMPONENT_KIND[c.kind].toLowerCase() ? ` · ${COMPONENT_KIND[c.kind]}` : ""}
                  </p>
                )}
                <ul className="divide-y divide-line border-y border-line">
                  {c.ingredients.map((ing) => {
                    const s = scaleIngredient(ing, factor);
                    const done = ingredients.checked.has(ing.id);
                    return (
                      <li key={ing.id}>
                        <label className="flex cursor-pointer items-baseline gap-3 py-2.5">
                          <input type="checkbox" checked={done} onChange={() => ingredients.toggle(ing.id)} className="size-4 shrink-0 translate-y-0.5 accent-[var(--accent-ink)] print:hidden" />
                          <span className={cn("w-[5.5rem] shrink-0 text-right text-[14px] tabular", done && "text-muted line-through", s.scaled && "text-accent-ink")}>
                            {s.amountText}
                          </span>
                          <span className={cn("text-[14.5px]", done && "text-muted line-through")}>
                            {ing.name}
                            {ing.preparation && <span className="text-muted">, {ing.preparation}</span>}
                            {ing.isOptional && <span className="ml-1.5 text-[12px] text-muted">(optional)</span>}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
          {ingredients.checked.size > 0 && (
            <button type="button" onClick={ingredients.reset} className="mt-3 text-[12.5px] text-accent-ink underline print:hidden">
              Häkchen zurücksetzen
            </button>
          )}
          <p className="mt-4 text-[12px] leading-relaxed text-muted">Temperaturen und Zeiten werden nicht umgerechnet.</p>
        </aside>

        <div className="flex min-w-0 flex-col gap-10">
          <section>
            <h2 className="display mb-5 text-3xl">Zubereitung</h2>
            {stepList.length === 0 ? (
              <p className="italic text-muted">Zubereitungsschritte offen.</p>
            ) : (
              <ol className="flex flex-col gap-1">
                {stepList.map((s, i) => {
                  const done = steps.checked.has(s.id);
                  return (
                    <li key={s.id}>
                      <label className="flex cursor-pointer gap-4 rounded-md py-3 pr-2 transition-colors hover:bg-sunken/60">
                        <span className={cn("display w-9 shrink-0 text-right text-[1.7rem] leading-none text-gold", done && "opacity-40")}>{i + 1}</span>
                        <span className={cn("flex-1 text-[15.5px] leading-relaxed", done && "text-muted line-through decoration-line-strong")}>
                          {s.title}
                          {s.description && <span className="mt-1 block text-[14px] text-muted">{s.description}</span>}
                        </span>
                        <input type="checkbox" checked={done} onChange={() => steps.toggle(s.id)} className="mt-1 size-4 shrink-0 accent-[var(--accent-ink)] print:hidden" aria-label={`Schritt ${i + 1} erledigt`} />
                      </label>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {version.plating && (
            <Section title="Anrichten & Garnieren">
              <Prose text={version.plating} />
            </Section>
          )}
          {version.tips && (
            <Section title="Tipps & Varianten">
              <Prose text={version.tips} />
            </Section>
          )}
          {(version.winePairing || myWines.length > 0) && (
            <Section title="Passender Wein">
              {version.winePairing && <Prose text={version.winePairing} />}
              {myWines.length > 0 && (
                <div className={version.winePairing ? "mt-4" : ""}>
                  <p className="mb-1.5 text-[12px] font-medium text-muted">Aus meiner Weinwelt</p>
                  <ul className="flex flex-wrap gap-2">
                    {myWines.map((w) => (
                      <li key={w.id}>
                        <Link href={`/wine/${w.id}`} className="inline-flex items-center gap-1.5 rounded-full border border-line-strong px-3 py-1 text-[13.5px] hover:border-foreground">
                          {[w.producer, w.name, w.vintage].filter(Boolean).join(" ")}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Section>
          )}
          {version.makeAhead && (
            <Section title="Vorbereitung & Vorkochen">
              <Prose text={version.makeAhead} />
            </Section>
          )}
          {version.stockBatch && (
            <Section title="Vorratssauce">
              <p className="mb-3 text-muted">{version.stockBatch.note}</p>
              <div className="mb-3 flex flex-wrap items-center gap-3 print:hidden">
                <div className="inline-flex items-center rounded-full border border-line-strong">
                  <button type="button" onClick={() => setStockServings((n) => Math.max(1, n - 1))} className="inline-flex size-10 items-center justify-center" aria-label="Weniger">
                    <Minus className="size-4" />
                  </button>
                  <span className="min-w-[7rem] text-center text-[14px] tabular">{stockServings} Portionen</span>
                  <button type="button" onClick={() => setStockServings((n) => n + 1)} className="inline-flex size-10 items-center justify-center" aria-label="Mehr">
                    <Plus className="size-4" />
                  </button>
                </div>
                <Link href={`/stock?add=${encodeURIComponent(`Vorratssauce: ${recipe.title}`)}&recipe=${recipe.id}&portions=${stockServings}`} className="text-[13px] text-accent-ink underline">
                  In den Tiefkühlvorrat eintragen
                </Link>
              </div>
              <ul className="divide-y divide-line border-y border-line">
                {version.stockBatch.ingredients.map((i, k) => {
                  const s = scaleIngredient({ id: String(k), name: i.name, quantity: i.quantity, unit: i.unit, scalable: true, alternatives: [] }, stockServings / version.stockBatch!.servings);
                  return (
                    <li key={k} className="flex gap-3 py-2 text-[14.5px]">
                      <span className="w-[5.5rem] shrink-0 text-right tabular">{s.amountText}</span>
                      <span>{i.name}</span>
                    </li>
                  );
                })}
              </ul>
            </Section>
          )}
          {version.storage && (
            <Section title="Haltbarkeit">
              <Prose text={version.storage} />
            </Section>
          )}
          {version.freezing && (
            <Section title="Einfrieren & Vakuumieren">
              <Prose text={version.freezing} />
            </Section>
          )}
          {(recipe.memories || recipe.restaurantName || recipe.place || recipe.memoryDate) && (
            <Section title="Persönliche Erinnerung">
              {(recipe.restaurantName || recipe.place || recipe.memoryDate) && (
                <p className="mb-2 font-serif text-xl">
                  {[recipe.restaurantName, recipe.place, recipe.memoryDate ? formatDate(recipe.memoryDate) : null].filter(Boolean).join(" · ")}
                </p>
              )}
              {recipe.memories && <Prose text={recipe.memories} />}
            </Section>
          )}
          {recipe.inspirationNote && (
            <Section title="Hinweise aus der Quelle">
              <Prose text={recipe.inspirationNote} />
            </Section>
          )}

          <Section title="Meine Bewertung & Notizen" className="print:hidden">
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-4">
                <Stars value={recipe.personalRating} onChange={(n) => void patch({ personalRating: n }, "Bewertung gespeichert.")} />
                <select
                  value={recipe.status}
                  onChange={(e) => void patch({ status: e.target.value as RecipeStatus }, "Status gespeichert.")}
                  className="h-9 rounded-md border border-line bg-surface px-2 text-[13.5px]"
                  aria-label="Rezeptstatus"
                >
                  {(Object.keys(RECIPE_STATUS) as RecipeStatus[]).map((s) => (
                    <option key={s} value={s}>
                      {RECIPE_STATUS[s]}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={4}
                placeholder="Eigene Notizen, Erfahrungen beim Kochen …"
                className="w-full rounded-md border border-line-strong bg-surface p-3 text-[14.5px] focus-visible:border-foreground focus-visible:outline-none"
              />
              {notes !== (recipe.personalNotes ?? "") && (
                <Button size="sm" className="self-start" onClick={() => void patch({ personalNotes: notes || undefined }, "Notizen gespeichert.")}>
                  <Check /> Notizen speichern
                </Button>
              )}
            </div>
          </Section>
          {recipe.personalNotes && (
            <Section title="Meine Notizen" className="hidden print:block">
              <Prose text={recipe.personalNotes} />
            </Section>
          )}

          {openFields.length > 0 && (
            <Section title="Offene Angaben" className="print:hidden">
              <p className="mb-2 text-[13.5px] text-muted">Diese Angaben fehlen in der Quelle und wurden bewusst nicht ergänzt.</p>
              <div className="flex flex-wrap gap-1.5">
                {openFields.map((f) => (
                  <Badge key={f} tone="outline">
                    {f}
                  </Badge>
                ))}
              </div>
            </Section>
          )}

          <Section title="Versionen" className="print:hidden">
            <ul className="divide-y divide-line border-y border-line">
              {versions.map((v) => (
                <li key={v.id} className="flex flex-wrap items-center gap-3 py-3 text-[13.5px]">
                  <History className="size-4 text-muted" strokeWidth={1.6} />
                  <span className="font-medium tabular">Version {v.versionNumber}</span>
                  <span className="text-muted tabular">{formatDateTime(v.createdAt)}</span>
                  <Badge tone="outline">{ORIGIN_LABEL[v.origin]}</Badge>
                  {v.id === version.id && <Badge tone="accent">Aktiv</Badge>}
                  {v.changeSummary && <span className="w-full pl-7 text-muted">{v.changeSummary}</span>}
                  {v.id !== version.id && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => window.confirm(`Version ${v.versionNumber} wieder aktiv setzen? Die aktuelle Version bleibt erhalten.`) && void store.restoreVersion(recipe, v.id)}
                      className="ml-auto text-accent-ink underline"
                    >
                      Wiederherstellen
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </Section>

          {recipe.sources.length > 0 && (
            <Section title="Quellen">
              <ul className="text-[13.5px] text-muted">
                {recipe.sources.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
              <p className="mt-2 text-[12px] text-muted">
                Erstellt {formatDate(recipe.createdAt)} · Geändert {formatDate(recipe.updatedAt)}
              </p>
            </Section>
          )}
          <div className="print:hidden">
            <OriginalText pages={recipe.originalPages} />
          </div>
        </div>
      </div>
    </article>
  );
}
