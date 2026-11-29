"use client";

import { ArrowLeft, ImagePlus, Link2, Pencil, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useProvideKiContext, wineToText } from "@/lib/ai/context";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { EmptyHint } from "@/components/ui/section";
import { useDB, useMedia, useNow, useStoreState } from "@/lib/data/hooks";
import { recipeWines, tastings, type Wine, wines, useRecipeWines, useTastings, useWines } from "@/lib/data/lists";
import { store } from "@/lib/data/store";
import { formatCHF, formatDate } from "@/lib/format";
import { sortRecipes } from "@/lib/recipes/query";
import { drinkWindow, StarRating, WINE_STATUS, WineLabel, wineOrigin, wineTitle } from "./shared";

const area = "w-full rounded-md border border-line-strong bg-surface p-3 text-[14.5px] focus-visible:border-foreground focus-visible:outline-none";

export function WineDetail() {
  const { id } = useParams<{ id: string }>();
  const list = useWines();
  const wine = list.find((w) => w.id === id);
  if (!wine) return wines.loaded ? <EmptyHint action={<ButtonLink href="/wine" variant="outline">Zur Weinwelt</ButtonLink>}>Wein nicht gefunden.</EmptyHint> : <p className="eyebrow animate-pulse">Wird geladen …</p>;
  return <WineView key={wine.id} wine={wine} />;
}

function WineView({ wine }: { wine: Wine }) {
  useProvideKiContext({
    label: `Wein: ${[wine.producer, wine.name, wine.vintage].filter(Boolean).join(" ")}`,
    text: wineToText(wine),
    prompts: ["Welche Gerichte aus meinem Kochbuch passen dazu?", "Wann ist er auf dem Höhepunkt?", "Wie lange vorher dekantieren, welche Temperatur?"],
  });
  const router = useRouter();
  const db = useDB();
  const media = useMedia();
  const now = useNow();
  const { busy } = useStoreState();
  const allTastings = useTastings();
  const links = useRecipeWines();
  const [error, setError] = useState<string | null>(null);
  const [showTasting, setShowTasting] = useState(false);
  const [linkPick, setLinkPick] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const [tf, setTf] = useState({ tasted_on: new Date().toISOString().slice(0, 10), place: "", dish: "", recipe_id: "", tasting_notes: "", memory: "", personal_rating: null as number | null });

  const myTastings = allTastings.filter((t) => t.wine_id === wine.id).sort((a, b) => (b.tasted_on ?? "").localeCompare(a.tasted_on ?? ""));
  const linked = links.filter((l) => l.wine_id === wine.id).map((l) => db.recipes.find((r) => r.id === l.recipe_id)).filter(Boolean);
  const recipes = sortRecipes(db.recipes.filter((r) => !r.archivedAt), "title");
  const win = now ? drinkWindow(wine, now.getFullYear()) : null;
  const run = (p: Promise<unknown>) => p.catch((e: Error) => setError(e.message));

  const facts: [string, string | null][] = [
    ["Produzent / Weingut", wine.producer],
    ["Herkunft", wineOrigin(wine) || null],
    ["Rebsorten", wine.grapes.join(", ") || null],
    ["Weinstil", wine.style],
    ["Status", `${WINE_STATUS[wine.status]}${wine.status === "cellar" && wine.bottles !== null ? ` · ${wine.bottles} ${wine.bottles === 1 ? "Flasche" : "Flaschen"}` : ""}`],
    ["Preis", wine.price !== null ? (wine.currency === "CHF" || !wine.currency ? formatCHF(wine.price) : `${wine.currency} ${wine.price}`) : null],
    ["Trinkfenster", win?.text ?? null],
  ];

  async function addTasting(e: React.FormEvent) {
    e.preventDefault();
    await run(
      tastings
        .insert([
          {
            wine_id: wine.id,
            tasted_on: tf.tasted_on || null,
            place: tf.place || null,
            dish: tf.dish || null,
            recipe_id: tf.recipe_id || null,
            tasting_notes: tf.tasting_notes || null,
            memory: tf.memory || null,
            personal_rating: tf.personal_rating,
          },
        ])
        .then(async () => {
          if (tf.recipe_id) await recipeWines.link(tf.recipe_id, wine.id);
          setShowTasting(false);
          setTf({ ...tf, place: "", dish: "", recipe_id: "", tasting_notes: "", memory: "", personal_rating: null });
        }),
    );
  }

  return (
    <article className="animate-fade-up">
      <Link href="/wine" className="mb-6 inline-flex items-center gap-1.5 text-[13px] text-accent-ink hover:underline">
        <ArrowLeft className="size-3.5" /> Weinwelt
      </Link>
      {error && <p className="mb-4 rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger">{error}</p>}

      <header className="grid gap-8 md:grid-cols-[220px_1fr] md:gap-12">
        <div>
          <WineLabel wine={wine} media={media} className="aspect-[3/4] w-full max-w-[220px] rounded-md" />
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void run(store.uploadWineLabel(file, wine.id));
            }}
          />
          <Button variant="ghost" size="sm" className="mt-2" disabled={busy} onClick={() => fileInput.current?.click()}>
            <ImagePlus /> {busy ? "Wird hochgeladen …" : "Etikett / Foto"}
          </Button>
        </div>
        <div>
          <p className="eyebrow">{wine.producer ?? "Produzent offen"}</p>
          <h1 className="display mt-2 text-[2.6rem] md:text-6xl">{wineTitle(wine)}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Badge tone={wine.status === "cellar" ? "accent" : wine.status === "wishlist" ? "gold" : "neutral"}>{WINE_STATUS[wine.status]}</Badge>
            <StarRating value={wine.personal_rating} onChange={(n) => void run(wines.update(wine.id, { personal_rating: n }))} />
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-3 border-y border-line py-4 text-[13.5px]">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt className="text-[11.5px] text-muted">{k}</dt>
                <dd className={v ? "mt-0.5" : "mt-0.5 italic text-muted"}>{v ?? "offen"}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-5 flex flex-wrap gap-2">
            {wine.status === "cellar" && (wine.bottles ?? 0) > 0 && (
              <Button variant="outline" onClick={() => void run(wines.update(wine.id, { bottles: (wine.bottles ?? 1) - 1, ...((wine.bottles ?? 1) - 1 === 0 ? { status: "drunk" as const } : {}) }))}>
                Flasche entnehmen
              </Button>
            )}
            <ButtonLink href={`/wine/edit?id=${wine.id}`} variant="outline">
              <Pencil /> Bearbeiten
            </ButtonLink>
            <Button
              variant="ghost"
              className="text-danger"
              onClick={() => window.confirm(`«${wineTitle(wine)}» mit allen Verkostungen löschen?`) && void run(wines.remove([wine.id]).then(() => router.replace("/wine")))}
            >
              <Trash2 /> Löschen
            </Button>
          </div>
        </div>
      </header>

      <div className="mt-14 grid gap-12 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="display text-3xl">Verkostungen</h2>
            <Button size="sm" variant="outline" onClick={() => setShowTasting((s) => !s)}>
              {showTasting ? <X /> : <Plus />} {showTasting ? "Abbrechen" : "Verkostung erfassen"}
            </Button>
          </div>
          {showTasting && (
            <form onSubmit={(e) => void addTasting(e)} className="mb-6 flex flex-col gap-3 rounded-lg border border-line bg-surface p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Datum">
                  <Input type="date" value={tf.tasted_on} onChange={(e) => setTf({ ...tf, tasted_on: e.target.value })} />
                </Field>
                <Field label="Restaurant / Ort">
                  <Input value={tf.place} onChange={(e) => setTf({ ...tf, place: e.target.value })} />
                </Field>
                <Field label="Gericht">
                  <Input value={tf.dish} onChange={(e) => setTf({ ...tf, dish: e.target.value })} />
                </Field>
                <Field label="Eigenes Rezept (optional)">
                  <select value={tf.recipe_id} onChange={(e) => setTf({ ...tf, recipe_id: e.target.value })} className="h-12 rounded-md border border-line-strong bg-background px-2.5 text-[14px]">
                    <option value="">–</option>
                    {recipes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="Geschmacksnotizen">
                <textarea rows={3} className={area} value={tf.tasting_notes} onChange={(e) => setTf({ ...tf, tasting_notes: e.target.value })} />
              </Field>
              <Field label="Besondere Erinnerung">
                <textarea rows={2} className={area} value={tf.memory} onChange={(e) => setTf({ ...tf, memory: e.target.value })} />
              </Field>
              <div className="flex items-center justify-between">
                <StarRating value={tf.personal_rating} onChange={(n) => setTf({ ...tf, personal_rating: n })} />
                <Button type="submit">Speichern</Button>
              </div>
            </form>
          )}
          {myTastings.length === 0 ? (
            <EmptyHint>Noch keine Verkostung erfasst. Jede Flasche, jedes Glas darf ein eigenes Erlebnis sein.</EmptyHint>
          ) : (
            <ol className="flex flex-col gap-4">
              {myTastings.map((t) => {
                const recipe = t.recipe_id ? db.recipes.find((r) => r.id === t.recipe_id) : undefined;
                return (
                  <li key={t.id} className="border-l-2 border-gold/70 pl-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-serif text-xl">{[t.tasted_on ? formatDate(t.tasted_on) : "Datum offen", t.place].filter(Boolean).join(" · ")}</p>
                      {t.personal_rating ? <StarRating value={t.personal_rating} size="sm" /> : null}
                      <button type="button" aria-label="Verkostung löschen" className="ml-auto text-muted hover:text-danger" onClick={() => window.confirm("Verkostung löschen?") && void run(tastings.remove([t.id]))}>
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    {(t.dish || recipe) && (
                      <p className="text-[13.5px] text-muted">
                        Zu {t.dish}
                        {recipe && (
                          <>
                            {t.dish ? " · " : ""}
                            <Link href={`/recipes/${recipe.id}`} className="underline">
                              {recipe.title}
                            </Link>
                          </>
                        )}
                      </p>
                    )}
                    {t.tasting_notes && <p className="mt-1 text-[14.5px] leading-relaxed">{t.tasting_notes}</p>}
                    {t.memory && <p className="mt-1 text-[13.5px] italic text-muted">{t.memory}</p>}
                  </li>
                );
              })}
            </ol>
          )}

          {wine.research && (
            <div className="mt-10 border-t border-line pt-6">
              <h3 className="eyebrow mb-2">
                Recherche HEDONIST KI{wine.research.researched_at ? ` · Stand ${formatDate(wine.research.researched_at)}` : ""}
              </h3>
              {wine.research.description && <p className="whitespace-pre-line text-[15px] leading-relaxed">{wine.research.description}</p>}
              {wine.research.food_pairing && (
                <p className="mt-3 text-[14.5px]">
                  <span className="font-medium">Passt zu: </span>
                  {wine.research.food_pairing}
                </p>
              )}
              {(wine.research.prices ?? []).length > 0 && (
                <>
                  <p className="mb-1 mt-5 text-[12px] font-medium text-muted">Marktpreise</p>
                  <ul className="divide-y divide-line border-y border-line text-[14px]">
                    {(wine.research.prices ?? []).map((p, i) => (
                      <li key={i} className="flex items-baseline gap-3 py-2">
                        <span className="w-28 shrink-0 font-medium tabular">{p.currency === "CHF" ? formatCHF(p.amount) : `${p.currency} ${p.amount}`}</span>
                        <a href={p.url} target="_blank" rel="noreferrer" className="flex-1 underline decoration-line-strong underline-offset-2">
                          {p.seller}
                        </a>
                        {p.note && <span className="text-[12px] text-muted">{p.note}</span>}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {wine.research.uncertainties && <p className="mt-4 text-[13px] text-muted">Offen: {wine.research.uncertainties}</p>}
              {(wine.research.sources ?? []).length > 0 && (
                <details className="mt-4 text-[13px]">
                  <summary className="cursor-pointer text-accent-ink">Quellen ({wine.research.sources!.length})</summary>
                  <ul className="mt-2 flex flex-col gap-1">
                    {wine.research.sources!.map((s) => (
                      <li key={s.url}>
                        <a href={s.url} target="_blank" rel="noreferrer" className="hover:underline">
                          {s.title || s.url}
                        </a>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )}

          {(wine.notes || wine.memory) && (
            <div className="mt-10 border-t border-line pt-6">
              {wine.notes && (
                <>
                  <h3 className="eyebrow mb-2">Notizen</h3>
                  <p className="whitespace-pre-line text-[15px] leading-relaxed">{wine.notes}</p>
                </>
              )}
              {wine.memory && (
                <>
                  <h3 className="eyebrow mb-2 mt-5">Besondere Erinnerung</h3>
                  <p className="whitespace-pre-line text-[15px] leading-relaxed">{wine.memory}</p>
                </>
              )}
            </div>
          )}
        </section>

        <aside className="flex flex-col gap-10">
          <section>
            <h2 className="eyebrow mb-3">Passt zu meinen Rezepten</h2>
            {linked.length === 0 && <p className="mb-3 text-[13.5px] text-muted">Noch keine Rezepte verknüpft.</p>}
            <ul className="mb-3 divide-y divide-line border-y border-line empty:hidden">
              {linked.map((r) => (
                <li key={r!.id} className="flex items-center gap-2 py-2.5 text-[14.5px]">
                  <Link href={`/recipes/${r!.id}`} className="flex-1 hover:underline">
                    {r!.title}
                  </Link>
                  <button type="button" aria-label="Verknüpfung lösen" onClick={() => void run(recipeWines.unlink(r!.id, wine.id))} className="text-muted hover:text-danger">
                    <X className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <select value={linkPick} onChange={(e) => setLinkPick(e.target.value)} className="h-10 min-w-0 flex-1 rounded-md border border-line-strong bg-surface px-2 text-[13.5px]" aria-label="Rezept wählen">
                <option value="">Rezept wählen …</option>
                {recipes
                  .filter((r) => !linked.some((l) => l!.id === r.id))
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title}
                    </option>
                  ))}
              </select>
              <Button size="sm" variant="outline" disabled={!linkPick} onClick={() => void run(recipeWines.link(linkPick, wine.id).then(() => setLinkPick("")))}>
                <Link2 /> Verknüpfen
              </Button>
            </div>
          </section>

          <section>
            <h2 className="eyebrow mb-3">Externe Bewertungen</h2>
            {wine.external_ratings.length === 0 ? (
              <p className="text-[13.5px] text-muted">Keine erfasst. Nur mit Quelle eintragen.</p>
            ) : (
              <ul className="divide-y divide-line border-y border-line text-[13.5px]">
                {wine.external_ratings.map((r, i) => (
                  <li key={i} className="py-2.5">
                    <span className="font-medium">{r.score}</span> · {r.url ? <a href={r.url} target="_blank" rel="noreferrer" className="underline">{r.source}</a> : r.source}
                    {r.checked_on && <span className="text-muted"> · geprüft {formatDate(r.checked_on)}</span>}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-[11.5px] text-muted">Getrennt von deiner persönlichen Bewertung.</p>
          </section>
        </aside>
      </div>
    </article>
  );
}
