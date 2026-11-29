"use client";

import { Camera, ExternalLink, FileText, ImageUp, LoaderCircle, RotateCcw, Save, UtensilsCrossed, Wine as WineIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/section";
import { analysePhoto, draftToRecipe, draftToWine, prepareImage, setPendingPhoto, takePendingPhoto } from "@/lib/ai/client";
import type { PhotoKind, RecipeDraft, WineResearchResult } from "@/lib/ai/schemas";
import { ensureLoaded, type WineStatus, wines } from "@/lib/data/lists";
import { useSession } from "@/lib/auth/session";
import { store } from "@/lib/data/store";
import { formatCHF } from "@/lib/format";
import { cn } from "@/lib/utils";
import { WINE_STATUS } from "@/components/wine/shared";

type Kind = Exclude<PhotoKind, "other">;
type Phase = { step: "idle" } | { step: "working"; preview: string } | { step: "error"; message: string; preview?: string };

/**
 * One photo for everything: take a photo (camera on phones) or upload an
 * existing image. On desktop an image can also be dropped onto the area.
 * HEDONIST KI then recognises dish, wine or written recipe by itself.
 */
export function PhotoInput({ onPick, disabled, compact = false }: { onPick: (f: File) => void; disabled?: boolean; compact?: boolean }) {
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const handle = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) onPick(f);
  };
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const f = [...e.dataTransfer.files].find((x) => x.type.startsWith("image/"));
        if (f && !disabled) onPick(f);
      }}
      className={cn(
        "flex w-full flex-col gap-4 rounded-lg border bg-surface transition-colors",
        compact ? "p-5 md:p-6" : "p-6 md:p-8",
        dragOver ? "border-accent bg-accent-soft/40" : "border-line",
        disabled && "opacity-50",
      )}
    >
      <div className="flex items-start gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-ink">
          <Camera className="size-5" strokeWidth={1.5} />
        </span>
        <span>
          <span className={cn("display block", compact ? "text-2xl" : "text-3xl")}>Foto</span>
          <span className="mt-1 block text-[13.5px] leading-relaxed text-muted">
            Gericht, Weinetikett oder geschriebenes Rezept – HEDONIST KI erkennt selbst, was es ist, und bereitet Rezept oder Wein zum Prüfen vor.
          </span>
        </span>
      </div>
      <div className="flex w-full flex-wrap gap-2">
        <Button type="button" size="lg" disabled={disabled} onClick={() => camera.current?.click()} className="min-w-[10rem] flex-1">
          <Camera /> Foto aufnehmen
        </Button>
        <Button type="button" size="lg" variant="outline" disabled={disabled} onClick={() => library.current?.click()} className="min-w-[10rem] flex-1">
          <ImageUp /> Bild hochladen
        </Button>
      </div>
      <p className="hidden text-[12px] text-muted md:block">Oder ein Bild hierher ziehen.</p>
      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={handle} />
      <input ref={library} type="file" accept="image/*" className="hidden" onChange={handle} />
    </div>
  );
}

export function HintField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="text-[13px] font-medium">Zusatzinfo (optional, vor dem Foto eingeben)</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="z. B. «im Ristorante LEO gegessen, für 4 Personen» oder «Jahrgang 2019»"
        className="mt-1.5 h-12 w-full rounded-md border border-line-strong bg-surface px-3.5 text-[15px] focus-visible:border-foreground focus-visible:outline-none"
      />
    </label>
  );
}

/** Dashboard entry: hands the photo to the HEDONIST KI page, which analyses it. */
export function QuickPhoto() {
  const router = useRouter();
  const [hint, setHint] = useState("");
  return (
    <div className="flex flex-col gap-3">
      <PhotoInput
        compact
        onPick={(f) => {
          setPendingPhoto(f, hint);
          router.push("/ai?auto=1");
        }}
      />
      <HintField value={hint} onChange={setHint} />
    </div>
  );
}

export function HedonistKi() {
  const router = useRouter();
  const session = useSession();
  const [kind, setKind] = useState<Kind | null>(null);
  const [phase, setPhase] = useState<Phase>({ step: "idle" });
  const [hint, setHint] = useState("");
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [lastFile, setLastFile] = useState<File | null>(null);
  const [unclear, setUnclear] = useState<{ label: string } | null>(null);
  const [recipe, setRecipe] = useState<RecipeDraft | null>(null);
  const [wine, setWine] = useState<WineResearchResult | null>(null);
  const [cost, setCost] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [wineStatus, setWineStatus] = useState<WineStatus>("cellar");

  async function run(file: File, hintText: string, as?: Kind) {
    setKind(as ?? null);
    setRecipe(null);
    setWine(null);
    setUnclear(null);
    setLastFile(file);
    const preview = URL.createObjectURL(file);
    setPhase({ step: "working", preview });
    try {
      const img = await prepareImage(file);
      setPhoto(img.blob);
      const r = await analysePhoto(img, hintText, as);
      setCost(r.costChf);
      if (r.kind === "unclear") setUnclear({ label: r.label });
      else if (r.kind === "wine") {
        setKind("wine");
        setWine(r);
      } else {
        setKind(r.kind);
        setRecipe(r.draft);
      }
      setPhase({ step: "idle" });
    } catch (e) {
      setPhase({ step: "error", message: (e as Error).message, preview });
    }
  }

  // Photo handed over from the dashboard: start the analysis once after mount.
  useEffect(() => {
    const p = takePendingPhoto();
    if (!p) return;
    // Not cancelled on cleanup: the pending photo is consumed exactly once.
    setTimeout(() => {
      setHint(p.hint);
      void run(p.file, p.hint);
    }, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  function reset() {
    setKind(null);
    setUnclear(null);
    setRecipe(null);
    setWine(null);
    setPhoto(null);
    setPhase({ step: "idle" });
  }

  async function saveRecipe() {
    if (!recipe) return;
    setSaving(true);
    try {
      const r = draftToRecipe(recipe, kind === "recipe_text" ? "recipe_text" : "dish");
      await store.createRecipe(r);
      if (photo) await store.uploadPhotos([new File([photo], "foto.jpg", { type: "image/jpeg" })], r.id, true);
      router.push(`/recipes/${r.id}`);
    } catch (e) {
      setPhase({ step: "error", message: (e as Error).message });
      setSaving(false);
    }
  }

  async function saveWine() {
    if (!wine) return;
    setSaving(true);
    try {
      if (session.status !== "signedIn") throw new Error("Nicht angemeldet.");
      await ensureLoaded(wines, session.userId);
      const row = draftToWine(wine, wineStatus);
      await wines.insert([row as never]);
      if (photo) await store.uploadWineLabel(new File([photo], "etikett.jpg", { type: "image/jpeg" }), row.id as string);
      router.push(`/wine/${row.id}`);
    } catch (e) {
      setPhase({ step: "error", message: (e as Error).message });
      setSaving(false);
    }
  }

  const working = phase.step === "working";
  const showResult = recipe || wine || unclear;

  return (
    <div className="animate-fade-up">
      <PageHeader eyebrow="HEDONIST KI" title="Fotografieren statt tippen" intro="Ein Foto genügt. Du prüfst das Ergebnis und entscheidest, was gespeichert wird." />

      {!showResult && !working && (
        <div className="flex max-w-3xl flex-col gap-5">
          <HintField value={hint} onChange={setHint} />
          <PhotoInput onPick={(f) => void run(f, hint)} />
        </div>
      )}

      {unclear && !working && lastFile && (
        <section className="max-w-3xl rounded-lg border border-line bg-surface p-6">
          <p className="eyebrow">Nicht eindeutig</p>
          <p className="display mt-1 text-3xl">Was ist auf dem Foto?</p>
          {unclear.label && <p className="mt-2 text-[14px] text-muted">Erkannt: {unclear.label}</p>}
          <div className="mt-5 flex flex-wrap gap-2">
            <Button onClick={() => void run(lastFile, hint, "dish")}>
              <UtensilsCrossed /> Gericht
            </Button>
            <Button onClick={() => void run(lastFile, hint, "wine")}>
              <WineIcon /> Wein
            </Button>
            <Button onClick={() => void run(lastFile, hint, "recipe_text")}>
              <FileText /> Geschriebenes Rezept
            </Button>
            <Button variant="ghost" onClick={reset}>
              <RotateCcw /> Anderes Foto
            </Button>
          </div>
        </section>
      )}

      {phase.step === "error" && (
        <div className="mt-6 flex flex-col items-start gap-3">
          <FormMessage>{phase.message}</FormMessage>
          <Button variant="outline" onClick={reset}>
            <RotateCcw /> Neu beginnen
          </Button>
        </div>
      )}

      {working && (
        <div className="grid items-center gap-8 md:grid-cols-[320px_1fr]">
          {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
          <img src={phase.preview} alt="" className="aspect-square w-full rounded-lg object-cover" />
          <div>
            <p className="flex items-center gap-2 text-[16px]">
              <LoaderCircle className="size-5 animate-spin" />
              {kind === "wine" ? "Etikett wird gelesen und der Wein recherchiert …" : kind === "recipe_text" ? "Rezept wird abgeschrieben …" : kind === "dish" ? "Rezept wird erstellt …" : "HEDONIST KI schaut sich das Foto an …"}
            </p>
            <p className="mt-2 text-[13.5px] text-muted">{kind === "wine" ? "Die Web-Recherche dauert meist 1–2 Minuten." : "Rezepte dauern meist 20–40 Sekunden, eine Wein-Recherche 1–2 Minuten."}</p>
          </div>
        </div>
      )}

      {recipe && (
        <section className="mt-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="eyebrow">{[kind === "recipe_text" ? "Abgeschriebenes Rezept" : "Rezept aus Foto", recipe.category, recipe.cuisine].filter(Boolean).join(" · ")}</p>
              <h2 className="display mt-1 text-5xl">{recipe.title}</h2>
              {recipe.original_title && <p className="font-serif text-xl italic text-muted">{recipe.original_title}</p>}
              <p className="mt-2 text-[14px] text-muted">{[`${recipe.servings} Personen`, recipe.time_text, `Schwierigkeit ${recipe.difficulty}/5`].join(" · ")}</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={reset}>
                <RotateCcw /> Verwerfen
              </Button>
              <Button onClick={() => void saveRecipe()} disabled={saving}>
                <Save /> {saving ? "Wird gespeichert …" : "Ins Kochbuch übernehmen"}
              </Button>
            </div>
          </div>
          <p className="mt-5 max-w-2xl text-[15px] leading-relaxed">{recipe.description}</p>
          {recipe.uncertainties && <p className="mt-4 max-w-2xl rounded-md border border-gold/60 bg-gold-soft/40 px-4 py-3 text-[13.5px]">{kind === "recipe_text" ? "Beim Abschreiben unsicher" : "Nicht sicher erkennbar"}: {recipe.uncertainties}</p>}
          <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,340px)_1fr]">
            <div>
              <h3 className="display mb-3 text-2xl">Zutaten</h3>
              {recipe.components.map((c) => (
                <div key={c.name} className="mb-4">
                  {recipe.components.length > 1 && <p className="eyebrow mb-1">{c.name}</p>}
                  <ul className="divide-y divide-line border-y border-line text-[14.5px]">
                    {c.ingredients.map((i, k) => (
                      <li key={k} className="flex gap-3 py-2">
                        <span className="w-20 shrink-0 text-right tabular">
                          {i.quantity !== null ? `${i.quantity}${i.quantity_max ? `–${i.quantity_max}` : ""} ${i.unit ?? ""}` : ""}
                        </span>
                        <span>
                          {i.name}
                          {i.preparation ? <span className="text-muted">, {i.preparation}</span> : null}
                          {i.optional ? <span className="text-muted"> (optional)</span> : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div>
              <h3 className="display mb-3 text-2xl">Zubereitung</h3>
              <ol className="flex flex-col gap-3">
                {recipe.components.flatMap((c) => c.steps).map((s, i) => (
                  <li key={i} className="flex gap-3 text-[15px] leading-relaxed">
                    <span className="display w-6 shrink-0 text-xl text-gold">{i + 1}</span>
                    {s}
                  </li>
                ))}
              </ol>
              {[
                ["Anrichten", recipe.plating],
                ["Tipps & Varianten", recipe.tips],
                ["Passender Wein", recipe.wine_pairing],
              ].map(([t, v]) => (
                <div key={t} className="mt-6 border-t border-line pt-4">
                  <p className="eyebrow mb-1.5">{t}</p>
                  <p className="text-[15px] leading-relaxed">{v}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {wine && (
        <section className="mt-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="eyebrow">{wine.draft.producer ?? "Produzent offen"}</p>
              <h2 className="display mt-1 text-5xl">
                {wine.draft.name} {wine.draft.vintage ?? ""}
              </h2>
              <p className="mt-2 text-[14px] text-muted">{[wine.draft.appellation, wine.draft.region, wine.draft.country, wine.draft.grapes.join(", ")].filter(Boolean).join(" · ")}</p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <div className="flex gap-1.5">
                {(Object.keys(WINE_STATUS) as WineStatus[]).map((s) => (
                  <button key={s} type="button" onClick={() => setWineStatus(s)} aria-pressed={wineStatus === s} className={cn("rounded-full border px-3 py-1.5 text-[13px]", wineStatus === s ? "border-foreground bg-inverse text-on-inverse" : "border-line-strong")}>
                    {WINE_STATUS[s]}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={reset}>
                  <RotateCcw /> Verwerfen
                </Button>
                <Button onClick={() => void saveWine()} disabled={saving}>
                  <Save /> {saving ? "Wird gespeichert …" : "In der Weinwelt ablegen"}
                </Button>
              </div>
            </div>
          </div>
          <p className="mt-5 max-w-3xl text-[15px] leading-relaxed">{wine.draft.description}</p>
          <div className="mt-8 grid gap-10 lg:grid-cols-2">
            <div>
              <h3 className="eyebrow mb-2">Bewertungen (mit Quelle)</h3>
              {wine.draft.external_ratings.length === 0 ? (
                <p className="text-[14px] text-muted">Keine belegte Bewertung gefunden.</p>
              ) : (
                <ul className="divide-y divide-line border-y border-line text-[14.5px]">
                  {wine.draft.external_ratings.map((r, i) => (
                    <li key={i} className="flex items-baseline gap-3 py-2.5">
                      <span className="w-24 shrink-0 font-medium tabular">{r.score}</span>
                      <a href={r.url} target="_blank" rel="noreferrer" className="flex-1 underline decoration-line-strong underline-offset-2">
                        {r.source}
                        {r.vintage && r.vintage !== wine.draft.vintage ? ` (Jahrgang ${r.vintage})` : ""}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              <h3 className="eyebrow mb-2 mt-6">Preise</h3>
              {wine.draft.prices.length === 0 ? (
                <p className="text-[14px] text-muted">Kein belegter Preis gefunden.</p>
              ) : (
                <ul className="divide-y divide-line border-y border-line text-[14.5px]">
                  {wine.draft.prices.map((p, i) => (
                    <li key={i} className="flex items-baseline gap-3 py-2.5">
                      <span className="w-28 shrink-0 font-medium tabular">{p.currency === "CHF" ? formatCHF(p.amount) : `${p.currency} ${p.amount}`}</span>
                      <a href={p.url} target="_blank" rel="noreferrer" className="flex-1 underline decoration-line-strong underline-offset-2">
                        {p.seller}
                      </a>
                      {p.note && <span className="text-[12px] text-muted">{p.note}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              {(wine.draft.drink_from || wine.draft.drink_until) && (
                <p className="mb-4 text-[14.5px]">
                  <span className="eyebrow mr-2">Trinkfenster</span>
                  {wine.draft.drink_from ?? "…"}–{wine.draft.drink_until ?? "…"}
                </p>
              )}
              {wine.draft.food_pairing && (
                <p className="mb-4 text-[14.5px] leading-relaxed">
                  <span className="eyebrow mr-2">Passt zu</span>
                  {wine.draft.food_pairing}
                </p>
              )}
              {wine.draft.uncertainties && <p className="mb-4 rounded-md border border-gold/60 bg-gold-soft/40 px-4 py-3 text-[13.5px]">Offen / unsicher: {wine.draft.uncertainties}</p>}
              <h3 className="eyebrow mb-2">Quellen</h3>
              <ul className="flex flex-col gap-1 text-[13px]">
                {wine.sources.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-accent-ink hover:underline">
                      <ExternalLink className="size-3" /> {s.title || s.url}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {cost !== null && showResult && (
        <p className="mt-10 text-[12px] text-muted">
          <Badge tone="outline">Kosten dieser Anfrage ca. {formatCHF(cost)}</Badge>
        </p>
      )}
    </div>
  );
}
