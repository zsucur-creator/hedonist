"use client";

import { ArrowLeft, Plus, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input } from "@/components/ui/field";
import { EmptyHint } from "@/components/ui/section";
import { type ExternalRating, type Wine, type WineStatus, wines, useWines } from "@/lib/data/lists";
import { WINE_STATUS } from "./shared";

const small = "h-12 w-full rounded-md border border-line-strong bg-surface px-3 text-[15px] focus-visible:border-foreground focus-visible:outline-none";
const area = "w-full rounded-md border border-line-strong bg-surface p-3 text-[14.5px] leading-relaxed focus-visible:border-foreground focus-visible:outline-none";
const STYLES = ["Rotwein", "Weisswein", "Rosé", "Champagner", "Schaumwein", "Süsswein", "Likörwein", "Orange Wine"];

function Block({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <section className="grid gap-6 border-t border-line py-9 md:grid-cols-[220px_1fr] md:gap-10">
      <div>
        <h2 className="display text-2xl">{title}</h2>
        {intro && <p className="mt-2 text-[13px] leading-relaxed text-muted">{intro}</p>}
      </div>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </section>
  );
}

type Form = Omit<Wine, "id" | "created_at" | "updated_at" | "label_media_id" | "research">;

const empty: Form = {
  producer: null,
  name: "",
  vintage: null,
  country: null,
  region: null,
  appellation: null,
  grapes: [],
  style: null,
  status: "wishlist",
  bottles: null,
  price: null,
  currency: "CHF",
  drink_from: null,
  drink_until: null,
  personal_rating: null,
  external_ratings: [],
  notes: null,
  memory: null,
};

const t = (v: string) => (v.trim() ? v : null);
const n = (v: string) => (v.trim() ? Number(v.replace(",", ".")) : null);

export function WineEditor() {
  const id = useSearchParams().get("id");
  const list = useWines();
  const existing = id ? list.find((w) => w.id === id) : undefined;
  if (id && !existing) return wines.loaded ? <EmptyHint>Wein nicht gefunden.</EmptyHint> : <p className="eyebrow animate-pulse">Wird geladen …</p>;
  return <WineForm key={existing?.id ?? "new"} existing={existing} />;
}

function WineForm({ existing }: { existing?: Wine }) {
  const router = useRouter();
  const [f, setF] = useState<Form>(() => {
    if (!existing) return empty;
    const rest: Partial<Wine> = { ...existing };
    delete rest.id;
    delete rest.created_at;
    delete rest.updated_at;
    delete rest.label_media_id;
    delete rest.research;
    return rest as Form;
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));
  const setRating = (i: number, p: Partial<ExternalRating>) => set({ external_ratings: f.external_ratings.map((r, k) => (k === i ? { ...r, ...p } : r)) });

  async function save() {
    setError(null);
    if (!f.name.trim()) return setError("Bitte den Weinnamen eingeben.");
    if (f.external_ratings.some((r) => !r.source.trim() || !r.score.trim())) {
      return setError("Externe Bewertungen brauchen immer eine Quelle und einen Wert. Unvollständige Zeilen bitte entfernen.");
    }
    setSaving(true);
    try {
      if (existing) {
        await wines.update(existing.id, { ...f, updated_at: new Date().toISOString() } as Partial<Wine>);
        router.replace(`/wine/${existing.id}`);
      } else {
        const id = crypto.randomUUID();
        await wines.insert([{ ...f, id }]);
        router.replace(`/wine/${id}`);
      }
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <div className="animate-fade-up pb-24">
      <Link href={existing ? `/wine/${existing.id}` : "/wine"} className="mb-6 inline-flex items-center gap-1.5 text-[13px] text-accent-ink hover:underline">
        <ArrowLeft className="size-3.5" /> {existing ? "Zurück zum Wein" : "Weinwelt"}
      </Link>
      <p className="eyebrow">{existing ? "Wein bearbeiten" : "Neuer Wein"}</p>
      <h1 className="display mt-2 text-[2.6rem] md:text-6xl">{f.name || "Ohne Namen"}</h1>
      <p className="mt-3 max-w-xl text-[13.5px] text-muted">Nur bekannte Angaben eintragen. Leere Felder bleiben offen.</p>

      <Block title="Wein">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Produzent / Weingut">
            <Input value={f.producer ?? ""} onChange={(e) => set({ producer: t(e.target.value) })} placeholder="z. B. Bodegas y Viñedos Pintia" />
          </Field>
          <Field label="Weinname">
            <Input value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="z. B. Pintia" required />
          </Field>
          <Field label="Jahrgang">
            <Input type="number" min={1800} max={2200} value={f.vintage ?? ""} onChange={(e) => set({ vintage: n(e.target.value) })} />
          </Field>
          <Field label="Weinstil">
            <select value={f.style ?? ""} onChange={(e) => set({ style: t(e.target.value) })} className={small}>
              <option value="">– offen –</option>
              {[...new Set([...(f.style && !STYLES.includes(f.style) ? [f.style] : []), ...STYLES])].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label="Land">
            <Input value={f.country ?? ""} onChange={(e) => set({ country: t(e.target.value) })} />
          </Field>
          <Field label="Region">
            <Input value={f.region ?? ""} onChange={(e) => set({ region: t(e.target.value) })} />
          </Field>
          <Field label="Appellation">
            <Input value={f.appellation ?? ""} onChange={(e) => set({ appellation: t(e.target.value) })} placeholder="z. B. DO Toro" />
          </Field>
          <Field label="Rebsorten" hint="Mit Komma trennen">
            <Input value={f.grapes.join(", ")} onChange={(e) => set({ grapes: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} placeholder="z. B. Tinta de Toro" />
          </Field>
        </div>
      </Block>

      <Block title="Status & Keller">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(WINE_STATUS) as WineStatus[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => set({ status: s })}
              aria-pressed={f.status === s}
              className={`rounded-full border px-4 py-2 text-[14px] ${f.status === s ? "border-foreground bg-inverse text-on-inverse" : "border-line-strong"}`}
            >
              {WINE_STATUS[s]}
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Flaschen im Keller">
            <Input type="number" min={0} value={f.bottles ?? ""} onChange={(e) => set({ bottles: n(e.target.value) })} />
          </Field>
          <Field label="Preis / Kaufpreis">
            <Input inputMode="decimal" value={f.price ?? ""} onChange={(e) => set({ price: n(e.target.value) })} />
          </Field>
          <Field label="Währung">
            <Input value={f.currency ?? ""} maxLength={3} onChange={(e) => set({ currency: t(e.target.value.toUpperCase()) })} />
          </Field>
          <div />
          <Field label="Trinkfenster ab">
            <Input type="number" value={f.drink_from ?? ""} onChange={(e) => set({ drink_from: n(e.target.value) })} placeholder="Jahr" />
          </Field>
          <Field label="Trinkfenster bis">
            <Input type="number" value={f.drink_until ?? ""} onChange={(e) => set({ drink_until: n(e.target.value) })} placeholder="Jahr" />
          </Field>
        </div>
      </Block>

      <Block title="Notizen & Erinnerung" intro="Verkostungen mit Datum, Ort und Gericht erfasst du auf der Weinseite als eigene Erlebnisse.">
        <Field label="Persönliche Notizen">
          <textarea rows={3} className={area} value={f.notes ?? ""} onChange={(e) => set({ notes: t(e.target.value) })} />
        </Field>
        <Field label="Besondere Erinnerung">
          <textarea rows={2} className={area} value={f.memory ?? ""} onChange={(e) => set({ memory: t(e.target.value) })} />
        </Field>
      </Block>

      <Block title="Externe Bewertungen" intro="Getrennt von deiner persönlichen Bewertung und nur mit Quelle. Nichts aus dem Gedächtnis eintragen.">
        {f.external_ratings.map((r, i) => (
          <div key={i} className="grid gap-2 rounded-md border border-line p-3 sm:grid-cols-[1fr_7rem_1fr_9rem_auto]">
            <Input value={r.source} onChange={(e) => setRating(i, { source: e.target.value })} placeholder="Quelle, z. B. Robert Parker" aria-label="Quelle" />
            <Input value={r.score} onChange={(e) => setRating(i, { score: e.target.value })} placeholder="Wert" aria-label="Wert" />
            <Input value={r.url ?? ""} onChange={(e) => setRating(i, { url: e.target.value || undefined })} placeholder="Link (optional)" aria-label="Link" />
            <Input type="date" value={r.checked_on ?? ""} onChange={(e) => setRating(i, { checked_on: e.target.value || undefined })} aria-label="Geprüft am" />
            <Button type="button" variant="ghost" size="icon" aria-label="Entfernen" onClick={() => set({ external_ratings: f.external_ratings.filter((_, k) => k !== i) })}>
              <Trash2 />
            </Button>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => set({ external_ratings: [...f.external_ratings, { source: "", score: "" }] })}>
          <Plus /> Externe Bewertung
        </Button>
      </Block>

      <div className="sticky bottom-20 z-20 -mx-2 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-background/95 p-3 shadow-sm backdrop-blur lg:bottom-4">
        {error && <FormMessage>{error}</FormMessage>}
        <Button onClick={() => void save()} disabled={saving} className="ml-auto">
          <Save /> {saving ? "Wird gespeichert …" : existing ? "Speichern" : "Wein anlegen"}
        </Button>
      </div>
    </div>
  );
}
