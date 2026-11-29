"use client";

import { Plus, ShoppingBasket, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyHint, PageHeader } from "@/components/ui/section";
import { useSession } from "@/lib/auth/session";
import { useDB } from "@/lib/data/hooks";
import { shopping, useShopping } from "@/lib/data/lists";
import { parseIngredientLine } from "@/lib/recipes/edit";
import { sortRecipes } from "@/lib/recipes/query";
import { currentVersion, lineText } from "@/lib/recipes/shopping";
import { addToShopping } from "@/lib/recipes/shopping-actions";
import { cn } from "@/lib/utils";

export function ShoppingView() {
  const items = useShopping();
  const db = useDB();
  const session = useSession();
  const [manual, setManual] = useState("");
  const [pick, setPick] = useState("");
  const [pickServings, setPickServings] = useState<number | "">("");
  const [error, setError] = useState<string | null>(null);
  const userId = session.status === "signedIn" ? session.userId : null;

  const open = items.filter((i) => !i.checked);
  const checked = items.filter((i) => i.checked);
  const recipes = useMemo(() => sortRecipes(db.recipes.filter((r) => !r.archivedAt), "title"), [db.recipes]);
  const picked = recipes.find((r) => r.id === pick);
  const run = (p: Promise<unknown>) => p.catch((e: Error) => setError(e.message));

  return (
    <div className="animate-fade-up">
      <PageHeader eyebrow="Küche" title="Einkaufsliste" intro="Zutaten aus mehreren Rezepten, nach Personenzahl berechnet und zusammengefasst." />

      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section>
          {error && <p className="mb-4 rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger">{error}</p>}
          {items.length === 0 ? (
            <EmptyHint>
              Die Einkaufsliste ist leer. Füge Rezepte rechts hinzu oder auf einer Rezeptseite über «Einkaufsliste».
            </EmptyHint>
          ) : (
            <>
              <ul className="divide-y divide-line border-y border-line">
                {[...open, ...checked].map((i) => (
                  <li key={i.id} className="flex items-start gap-3 py-3">
                    <input
                      type="checkbox"
                      checked={i.checked}
                      onChange={() => void run(shopping.update(i.id, { checked: !i.checked }))}
                      className="mt-1 size-5 shrink-0 accent-[var(--accent-ink)]"
                      aria-label={`${i.name} abhaken`}
                    />
                    <div className={cn("min-w-0 flex-1", i.checked && "text-muted line-through")}>
                      <p className="text-[16px]">{lineText({ name: i.name, quantity: i.quantity ?? undefined, unit: i.unit ?? undefined })}</p>
                      {i.sources.length > 0 && (
                        <p className="text-[12px] text-muted">
                          {i.sources.map((s, k) => (
                            <span key={s.recipeId}>
                              {k > 0 && " · "}
                              <Link href={`/recipes/${s.recipeId}`} className="hover:underline">
                                {s.title}
                              </Link>
                            </span>
                          ))}
                        </p>
                      )}
                    </div>
                    <button type="button" aria-label="Entfernen" onClick={() => void run(shopping.remove([i.id]))} className="p-1 text-muted hover:text-danger">
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap gap-2">
                {checked.length > 0 && (
                  <Button variant="outline" size="sm" onClick={() => void run(shopping.remove(checked.map((c) => c.id)))}>
                    Abgehakte entfernen ({checked.length})
                  </Button>
                )}
                <Button variant="ghost" size="sm" className="text-danger" onClick={() => window.confirm("Ganze Einkaufsliste leeren?") && void run(shopping.remove(items.map((c) => c.id)))}>
                  Liste leeren
                </Button>
              </div>
            </>
          )}
        </section>

        <aside className="flex flex-col gap-6">
          <div className="rounded-lg border border-line bg-surface p-5">
            <p className="eyebrow mb-3">Rezept hinzufügen</p>
            <select
              value={pick}
              onChange={(e) => {
                setPick(e.target.value);
                const r = recipes.find((x) => x.id === e.target.value);
                setPickServings(r ? currentVersion(r)?.servings ?? 4 : "");
              }}
              className="h-11 w-full rounded-md border border-line-strong bg-background px-2.5 text-[14px]"
            >
              <option value="">Rezept wählen …</option>
              {recipes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
            {picked && (
              <div className="mt-3 flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  value={pickServings}
                  onChange={(e) => setPickServings(e.target.value ? Number(e.target.value) : "")}
                  className="h-11 w-20 rounded-md border border-line-strong bg-background px-2.5 text-[14px]"
                  aria-label="Anzahl"
                />
                <span className="text-[13.5px] text-muted">{picked.servingsUnit === "pieces" ? (picked.servingsLabel ?? "Stück") : "Personen"}</span>
                <Button
                  className="ml-auto"
                  disabled={!userId || !pickServings}
                  onClick={() => userId && void run(addToShopping([{ recipe: picked, servings: Number(pickServings) }], userId).then(() => setPick("")))}
                >
                  <ShoppingBasket /> Hinzufügen
                </Button>
              </div>
            )}
          </div>
          <form
            className="rounded-lg border border-line bg-surface p-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!manual.trim()) return;
              const p = parseIngredientLine(manual);
              void run(shopping.insert([{ name: p.name, quantity: p.quantity ?? null, unit: p.unit ?? null, sources: [], position: items.length }]).then(() => setManual("")));
            }}
          >
            <p className="eyebrow mb-3">Eigener Eintrag</p>
            <div className="flex gap-2">
              <input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="z. B. 2 l Mineralwasser" className="h-11 flex-1 rounded-md border border-line-strong bg-background px-3 text-[14px]" />
              <Button type="submit" variant="outline" size="icon" aria-label="Eigenen Eintrag hinzufügen">
                <Plus />
              </Button>
            </div>
          </form>
        </aside>
      </div>
    </div>
  );
}
