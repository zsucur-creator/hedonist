"use client";

/** Start page: HEDONIST KI suggests once a day what to cook and which wine to open. */
import { RefreshCw, Sparkles, Wine as WineIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { buildLibrary } from "@/lib/ai/context";
import type { SuggestResult } from "@/lib/ai/schemas";
import { useDB, useStoreState } from "@/lib/data/hooks";
import { stock as stockCache, useStock, useWines, wines as wineCache } from "@/lib/data/lists";
import { formatLongDate } from "@/lib/format";

type Stored = SuggestResult & { day: string };
const KEY = "hedonist:suggestion";
const SEASON = ["Winter", "Winter", "Frühling", "Frühling", "Frühling", "Sommer", "Sommer", "Sommer", "Herbst", "Herbst", "Herbst", "Winter"];

const zurichDay = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Zurich" });

export function DailySuggestion() {
  const db = useDB();
  const { phase } = useStoreState();
  const wines = useWines();
  const stock = useStock();
  const [s, setS] = useState<Stored | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const library = useMemo(() => buildLibrary(db, wines, stock), [db, wines, stock]);
  const ready = phase === "ready" && db.recipes.length > 0 && wineCache.loaded && stockCache.loaded;

  const load = useCallback(
    async (force = false) => {
      const day = zurichDay();
      if (!force) {
        try {
          const cached = JSON.parse(localStorage.getItem(KEY) ?? "null") as Stored | null;
          if (cached?.day === day) return setS(cached);
        } catch {}
      }
      setBusy(true);
      setError(null);
      try {
        const now = new Date();
        const today = `${formatLongDate(now)}, ${SEASON[Number(day.slice(5, 7)) - 1]}, Region Zürich`;
        const res = await fetch("/api/ai/suggest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ today, library }) });
        const j = await res.json().catch(() => ({ error: "Keine gültige Antwort." }));
        if (!res.ok) throw new Error(j.error ?? `Fehler ${res.status}`);
        const stored = { ...(j as SuggestResult), day };
        setS(stored);
        try {
          localStorage.setItem(KEY, JSON.stringify(stored));
        } catch {}
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [library],
  );

  useEffect(() => {
    if (!ready || s || busy || error) return;
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [ready, s, busy, error, load]);

  if (!ready && !s) return null;
  const recipe = s?.recipe_id ? db.recipes.find((r) => r.id === s.recipe_id) : undefined;
  const wine = s?.wine_id ? wines.find((w) => w.id === s.wine_id) : undefined;

  return (
    <section className="rounded-xl border border-gold/40 bg-gold-soft/40 p-5 md:p-6" aria-label="Vorschlag von HEDONIST KI">
      <div className="flex items-center gap-2">
        <Sparkles className="size-4 text-gold" strokeWidth={1.8} />
        <p className="eyebrow">HEDONIST KI · Vorschlag für heute</p>
        <button type="button" onClick={() => void load(true)} disabled={busy} className="ml-auto inline-flex size-9 items-center justify-center rounded-full text-muted hover:bg-sunken disabled:opacity-40" aria-label="Neuer Vorschlag" title="Neuer Vorschlag">
          <RefreshCw className={busy ? "size-4 animate-spin" : "size-4"} />
        </button>
      </div>
      {busy && !s && <p className="mt-3 animate-pulse text-[15px] text-muted">HEDONIST KI schaut in Kochbuch, Keller und Vorrat …</p>}
      {error && !s && <p className="mt-3 text-[14px] text-muted">{error}</p>}
      {s && (
        <div className={busy ? "opacity-50" : ""}>
          <p className="display mt-3 text-2xl leading-snug md:text-[1.75rem]">
            {recipe ? (
              <Link href={`/recipes/${recipe.id}`} className="hover:underline">
                {s.headline}
              </Link>
            ) : (
              s.headline
            )}
          </p>
          <p className="mt-2 text-[15px] leading-relaxed">{s.reason}</p>
          <p className="mt-3 flex items-start gap-2 text-[14.5px]">
            <WineIcon className="mt-0.5 size-4 shrink-0 text-muted" />
            {wine ? (
              <Link href={`/wine/${wine.id}`} className="hover:underline">
                {s.wine}
              </Link>
            ) : (
              s.wine
            )}
          </p>
          {s.idea && <p className="mt-2 text-[13.5px] text-muted">{s.idea}</p>}
        </div>
      )}
    </section>
  );
}
