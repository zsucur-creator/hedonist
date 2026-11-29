"use client";

import { Flame, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/ui/section";
import { useDB } from "@/lib/data/hooks";
import { matchesSearch, sortRecipes } from "@/lib/recipes/query";
import { currentVersion } from "@/lib/recipes/shopping";
import { servingsText } from "./recipe-card";

/** Entry to the cooking mode: pick a recipe. Recipes with saved progress come first. */
export function CookingIndex() {
  const db = useDB();
  const [q, setQ] = useState("");
  const inProgress = new Set(
    db.recipes
      .filter((r) => {
        try {
          return !!localStorage.getItem(`hedonist:cook:${r.id}`);
        } catch {
          return false;
        }
      })
      .map((r) => r.id),
  );
  const list = sortRecipes(db.recipes.filter((r) => !r.archivedAt && matchesSearch(r, q)), "title").sort(
    (a, b) => Number(inProgress.has(b.id)) - Number(inProgress.has(a.id)),
  );
  return (
    <div className="animate-fade-up">
      <PageHeader eyebrow="Cooking Mode" title="Was kochst du?" intro="Grosse Schrift, Schritt für Schritt, mehrere Timer und Bildschirm wachhalten." />
      <label className="relative mb-6 block max-w-lg">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rezept suchen" className="h-12 w-full rounded-md border border-line-strong bg-surface pl-10 pr-3 text-[16px]" />
      </label>
      <ul className="divide-y divide-line border-y border-line">
        {list.map((r) => {
          const v = currentVersion(r);
          return (
            <li key={r.id}>
              <Link href={`/recipes/${r.id}/cook`} className="flex items-center gap-4 py-4 hover:bg-sunken/60">
                <Flame className="size-5 shrink-0 text-gold" strokeWidth={1.6} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[17px]">{r.title}</p>
                  <p className="text-[13px] text-muted">{[v ? servingsText(r, v.servings) : null, v?.totalTimeText].filter(Boolean).join(" · ")}</p>
                </div>
                {inProgress.has(r.id) && <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[12px] text-accent-ink">Fortsetzen</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
