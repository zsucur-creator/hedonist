"use client";

import { Printer } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useDB, useMedia, useNow, useStoreState } from "@/lib/data/hooks";
import type { Recipe } from "@/lib/data/types";
import { formatDate } from "@/lib/format";
import { RECIPE_STATUS } from "@/lib/labels";
import { CATEGORIES } from "@/lib/modules";
import { recipeCategories } from "@/lib/recipes/query";
import { scaleIngredient } from "@/lib/recipes/scale";
import { currentVersion } from "@/lib/recipes/shopping";
import { servingsText } from "./recipe-card";
import { coverFor, RecipePhoto } from "./recipe-photo";

function PrintRecipe({ recipe, media }: { recipe: Recipe; media: ReturnType<typeof useMedia> }) {
  const v = currentVersion(recipe)!;
  const steps = v.components.flatMap((c) => c.steps);
  const cover = coverFor(media, recipe.id);
  const sections: [string, string | undefined][] = [
    ["Anrichten & Garnieren", v.plating],
    ["Tipps & Varianten", v.tips],
    ["Passender Wein", v.winePairing],
    ["Vorbereitung & Vorkochen", v.makeAhead],
    ["Haltbarkeit", v.storage],
    ["Einfrieren & Vakuumieren", v.freezing],
    ["Persönliche Erinnerung", [recipe.restaurantName, recipe.place, recipe.memoryDate ? formatDate(recipe.memoryDate) : null, recipe.memories].filter(Boolean).join(" · ") || undefined],
    ["Notizen", recipe.personalNotes],
  ];
  return (
    <article id={`r-${recipe.id}`} className="print-break pt-2">
      <p className="eyebrow">{[recipe.category, recipe.subcategory, recipe.cuisine].filter(Boolean).join(" · ")}</p>
      <h2 className="display mt-1 text-4xl">{recipe.title}</h2>
      {recipe.originalTitle && <p className="font-serif text-lg italic text-muted">{recipe.originalTitle}</p>}
      <p className="mt-2 text-[12px] text-muted">
        {[servingsText(recipe, v.servings), v.totalTimeText, RECIPE_STATUS[recipe.status], recipe.isReconstruction ? "Rekonstruktion" : null].filter(Boolean).join(" · ")}
      </p>
      {cover?.url && <RecipePhoto item={cover} alt={recipe.title} className="avoid-break mt-4 aspect-[16/9] rounded-md" />}
      <div className="mt-6 grid grid-cols-[38%_1fr] gap-8">
        <div>
          <h3 className="eyebrow mb-2">Zutaten</h3>
          {v.components.map((c) => (
            <div key={c.id} className="mb-3 avoid-break">
              {v.components.length > 1 && <p className="mb-1 text-[12px] font-semibold">{c.name}</p>}
              <ul className="text-[12.5px] leading-snug">
                {c.ingredients.map((i) => (
                  <li key={i.id} className="flex gap-2 py-0.5">
                    <span className="w-16 shrink-0 text-right tabular">{scaleIngredient(i, 1).amountText}</span>
                    <span>
                      {i.name}
                      {i.preparation ? `, ${i.preparation}` : ""}
                      {i.isOptional ? " (optional)" : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div>
          <h3 className="eyebrow mb-2">Zubereitung</h3>
          <ol className="text-[12.5px] leading-relaxed">
            {steps.map((s, i) => (
              <li key={s.id} className="avoid-break flex gap-2 py-1">
                <span className="w-5 shrink-0 font-serif text-base text-gold">{i + 1}</span>
                <span>{s.title}</span>
              </li>
            ))}
            {steps.length === 0 && <li className="italic text-muted">Zubereitungsschritte offen.</li>}
          </ol>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-x-8 gap-y-3 text-[12px] leading-relaxed">
        {sections
          .filter(([, t]) => t)
          .map(([title, t]) => (
            <div key={title} className="avoid-break">
              <h3 className="eyebrow mb-1">{title}</h3>
              <p className="whitespace-pre-line">{t}</p>
            </div>
          ))}
      </div>
      {recipe.isReconstruction && <p className="mt-4 text-[11px] italic text-muted">Rekonstruktion: {recipe.reconstructionNote ?? "kein bestätigtes Originalrezept."}</p>}
    </article>
  );
}

/** Print view: one recipe (?id=…) or the whole cookbook with table of contents. */
export function PrintCookbook() {
  const db = useDB();
  const media = useMedia();
  const now = useNow();
  const { phase } = useStoreState();
  const id = useSearchParams().get("id");
  const all = db.recipes.filter((r) => !r.archivedAt);
  const list = id ? all.filter((r) => r.id === id) : all;

  // Order by category (cookbook order), then title.
  const catIndex = (r: Recipe) => {
    const i = CATEGORIES.findIndex((c) => recipeCategories(r).includes(c));
    return i === -1 ? 99 : i;
  };
  const ordered = [...list].sort((a, b) => catIndex(a) - catIndex(b) || a.title.localeCompare(b.title, "de-CH"));
  const groups = new Map<string, Recipe[]>();
  for (const r of ordered) {
    const g = r.category ?? "Weitere";
    groups.set(g, [...(groups.get(g) ?? []), r]);
  }

  if (phase !== "ready") return <p className="eyebrow animate-pulse">Wird geladen …</p>;

  return (
    <div className="mx-auto max-w-[820px]">
      <div className="mb-8 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-surface p-4 print:hidden">
        <p className="flex-1 text-[14px]">
          {id ? "Druckansicht des Rezepts." : `Gesamtes Kochbuch mit ${ordered.length} Rezepten und Inhaltsverzeichnis.`} Im Druckdialog «Als PDF sichern» wählen, um ein PDF zu erhalten.
        </p>
        <Button onClick={() => window.print()}>
          <Printer /> Drucken / PDF
        </Button>
      </div>

      {!id && (
        <section className="flex min-h-[85vh] flex-col justify-between">
          <div className="pt-24 text-center">
            <p className="font-serif text-6xl font-medium tracking-[0.3em]">HEDONIST</p>
            <p className="mt-4 font-serif text-2xl italic text-muted">Kochen & Geniessen</p>
          </div>
          <p className="text-center text-[12px] text-muted">{now ? `Stand ${formatDate(now)}` : ""} · {ordered.length} Rezepte</p>
        </section>
      )}
      {!id && (
        <section className="print-break">
          <h2 className="display mb-6 text-4xl">Inhalt</h2>
          {[...groups.entries()].map(([g, rs]) => (
            <div key={g} className="mb-5 avoid-break">
              <p className="eyebrow mb-1.5">{g}</p>
              <ol className="text-[13.5px]">
                {rs.map((r) => (
                  <li key={r.id} className="flex items-baseline gap-2 py-0.5">
                    <a href={`#r-${r.id}`} className="hover:underline">
                      {r.title}
                    </a>
                    <span className="flex-1 border-b border-dotted border-line-strong" />
                    <span className="text-[11.5px] text-muted">{r.subcategory ?? ""}</span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </section>
      )}
      {ordered.map((r) => (
        <PrintRecipe key={r.id} recipe={r} media={media} />
      ))}
    </div>
  );
}
