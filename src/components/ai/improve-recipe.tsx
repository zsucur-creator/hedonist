"use client";

/**
 * «Mit HEDONIST KI verbessern»: proposal with explained changes; on
 * confirmation it becomes a new version (the previous one stays restorable).
 */
import { Check, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { buildLibrary, improvementToVersion, recipeToText } from "@/lib/ai/context";
import type { ImproveResult } from "@/lib/ai/schemas";
import { useDB } from "@/lib/data/hooks";
import { useStock, useWines } from "@/lib/data/lists";
import { store } from "@/lib/data/store";
import type { Recipe, RecipeVersion } from "@/lib/data/types";
import { formatAmount } from "@/lib/recipes/scale";

const WISHES = ["Raffinierter, auf Sterne-Niveau", "Einfacher und schneller", "Leichter / weniger Fett", "Besser vorbereitbar für Gäste", "Saisonal angepasst"];

export function ImproveRecipe({ recipe, version, onDone }: { recipe: Recipe; version: RecipeVersion; onDone: (msg: string) => void }) {
  const [open, setOpen] = useState(false);
  const [wish, setWish] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<(ImproveResult & { costChf: number }) | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const db = useDB();
  const wines = useWines();
  const stock = useStock();
  const library = useMemo(() => buildLibrary(db, wines, stock), [db, wines, stock]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  async function run() {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/ai/improve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipe: recipeToText(recipe, version), wish, library }),
      });
      const j = await res.json().catch(() => ({ error: "Keine gültige Antwort." }));
      if (!res.ok) throw new Error(j.error ?? `Fehler ${res.status}`);
      setResult(j);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function accept() {
    if (!result) return;
    setBusy(true);
    try {
      const v = improvementToVersion(recipe, version, result);
      await store.saveVersion({ ...recipe, updatedAt: new Date().toISOString() }, v);
      setOpen(false);
      setResult(null);
      onDone(`Neue Version ${v.versionNumber} gespeichert. Die bisherige Fassung bleibt unter «Versionen» erhalten.`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Sparkles className="text-gold" /> Mit HEDONIST KI verbessern
      </Button>
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        aria-label="Rezept verbessern"
        className="m-auto h-[92dvh] max-h-none w-[min(760px,96vw)] max-w-none rounded-xl bg-background p-0 text-foreground backdrop:bg-black/40"
      >
        <div className="flex h-full flex-col">
          <header className="flex items-center gap-3 border-b border-line px-6 py-4">
            <Sparkles className="size-5 text-gold" strokeWidth={1.7} />
            <div className="min-w-0 flex-1">
              <p className="eyebrow">HEDONIST KI</p>
              <p className="display truncate text-xl">{recipe.title} verbessern</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="inline-flex size-10 items-center justify-center" aria-label="Schliessen">
              <X className="size-5" />
            </button>
          </header>

          <div className="flex-1 overflow-y-auto px-6 py-5">
            {!result && (
              <>
                <p className="text-[15px] leading-relaxed text-muted">
                  HEDONIST KI überarbeitet Technik, Würzung, Ablauf, Anrichten und Wein und erklärt jede Änderung. Du entscheidest danach, ob die Fassung als neue Version übernommen wird.
                </p>
                <label className="mt-5 block text-[13px] font-medium" htmlFor="improve-wish">
                  Wunsch (optional)
                </label>
                <textarea
                  id="improve-wish"
                  value={wish}
                  onChange={(e) => setWish(e.target.value)}
                  rows={2}
                  placeholder="z. B. für 8 Personen als Vorspeise, ohne Rahm, intensiverer Jus …"
                  className="mt-2 w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-[15px]"
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  {WISHES.map((w) => (
                    <button key={w} type="button" onClick={() => setWish(w)} className="rounded-full border border-line-strong px-3 py-1.5 text-[13px] hover:bg-sunken">
                      {w}
                    </button>
                  ))}
                </div>
                <Button className="mt-6" variant="accent" size="lg" disabled={busy} onClick={() => void run()}>
                  <Sparkles /> {busy ? "HEDONIST KI überarbeitet das Rezept … (ca. 1 Minute)" : "Vorschlag erstellen"}
                </Button>
              </>
            )}

            {error && <p role="alert" className="mt-4 rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger">{error}</p>}

            {result && (
              <div>
                <p className="font-serif text-2xl leading-snug">{result.summary}</p>
                <h3 className="eyebrow mt-6">Änderungen</h3>
                <ul className="mt-2 space-y-2">
                  {result.suggestions.map((s, i) => (
                    <li key={i} className="rounded-md bg-surface px-4 py-3 text-[14.5px] leading-relaxed">
                      <span className="font-medium">{s.area}:</span> {s.text}
                    </li>
                  ))}
                </ul>
                <h3 className="eyebrow mt-6">Neue Fassung · {result.revised.servings} Personen{result.revised.time_text ? ` · ${result.revised.time_text}` : ""}</h3>
                {result.revised.components.map((c, i) => (
                  <div key={i} className="mt-4">
                    <p className="font-medium">{c.name}</p>
                    <ul className="mt-1 text-[14px] text-muted">
                      {c.ingredients.map((x, j) => (
                        <li key={j}>
                          {x.quantity != null ? `${formatAmount(x.quantity, x.unit ?? undefined)}${x.quantity_max != null ? `–${formatAmount(x.quantity_max, x.unit ?? undefined)}` : ""} ` : ""}
                          {x.unit ? `${x.unit} ` : ""}
                          {x.name}
                          {x.preparation ? `, ${x.preparation}` : ""}
                        </li>
                      ))}
                    </ul>
                    <ol className="mt-2 list-decimal space-y-1 pl-5 text-[14px]">
                      {c.steps.map((s, j) => (
                        <li key={j}>
                          {s.title}
                          {s.chef_note && <span className="block text-muted">Hinweis: {s.chef_note}</span>}
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
                {result.revised.plating && (
                  <p className="mt-4 text-[14px]">
                    <span className="font-medium">Anrichten:</span> {result.revised.plating}
                  </p>
                )}
                {result.revised.wine_pairing && (
                  <p className="mt-2 text-[14px]">
                    <span className="font-medium">Wein:</span> {result.revised.wine_pairing}
                  </p>
                )}
                <p className="mt-4 text-[12px] text-muted">Kosten dieser Anfrage ca. CHF {result.costChf.toFixed(2)}</p>
              </div>
            )}
          </div>

          {result && (
            <footer className="flex flex-wrap gap-2 border-t border-line px-6 py-4">
              <Button variant="accent" disabled={busy} onClick={() => void accept()}>
                <Check /> Als neue Version übernehmen
              </Button>
              <Button variant="outline" disabled={busy} onClick={() => setResult(null)}>
                Anderer Wunsch
              </Button>
              <Button variant="ghost" disabled={busy} onClick={() => setOpen(false)}>
                Verwerfen
              </Button>
            </footer>
          )}
        </div>
      </dialog>
    </>
  );
}
