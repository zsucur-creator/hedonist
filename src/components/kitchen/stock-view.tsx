"use client";

import { Check, Snowflake, Trash2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { EmptyHint, PageHeader } from "@/components/ui/section";
import { useNow } from "@/lib/data/hooks";
import { stock, useStock } from "@/lib/data/lists";
import { formatDate } from "@/lib/format";

const today = () => new Date().toISOString().slice(0, 10);
/** Adds months and clamps to the last day (29.11. + 3 Monate → 28.02., not 01.03.). */
export const addMonths = (iso: string, m: number) => {
  const [y, mo, d] = iso.split("-").map(Number);
  const target = new Date(Date.UTC(y, mo - 1 + m, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return target.toISOString().slice(0, 10);
};

export function StockView() {
  const items = useStock();
  const now = useNow();
  const params = useSearchParams();
  const [form, setForm] = useState(() => ({
    name: params.get("add") ?? "",
    recipe_id: params.get("recipe"),
    portions: params.get("portions") ?? "",
    quantity: "",
    unit: "",
    location: "Tiefkühler",
    frozen_on: today(),
    use_by: "",
    vacuum: true,
    notes: "",
  }));
  const [error, setError] = useState<string | null>(null);
  const [showConsumed, setShowConsumed] = useState(false);
  const set = (p: Partial<typeof form>) => setForm((f) => ({ ...f, ...p }));

  const active = items.filter((i) => !i.consumed_at).sort((a, b) => (a.use_by ?? "9999").localeCompare(b.use_by ?? "9999"));
  const consumed = items.filter((i) => i.consumed_at);
  const todayIso = now ? now.toISOString().slice(0, 10) : null;

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    try {
      await stock.insert([
        {
          name: form.name.trim(),
          recipe_id: form.recipe_id,
          portions: form.portions ? Number(form.portions) : null,
          quantity: form.quantity ? Number(form.quantity.replace(",", ".")) : null,
          unit: form.unit || null,
          location: form.location,
          frozen_on: form.frozen_on || null,
          use_by: form.use_by || null,
          vacuum: form.vacuum,
          notes: form.notes || null,
        },
      ]);
      set({ name: "", recipe_id: null, portions: "", quantity: "", unit: "", notes: "", use_by: "" });
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="animate-fade-up">
      <PageHeader eyebrow="Küche" title="Vorräte" intro="Tiefkühlvorrat und Vorratssaucen mit Einfrier- und Verbrauchsdatum." />
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section>
          {error && <p className="mb-4 rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger">{error}</p>}
          {active.length === 0 ? (
            <EmptyHint>Noch keine Vorräte erfasst.</EmptyHint>
          ) : (
            <ul className="divide-y divide-line border-y border-line">
              {active.map((i) => {
                const overdue = todayIso && i.use_by && i.use_by < todayIso;
                const soon = todayIso && i.use_by && !overdue && i.use_by <= new Date(Date.parse(todayIso) + 14 * 864e5).toISOString().slice(0, 10);
                return (
                  <li key={i.id} className="flex flex-wrap items-start gap-3 py-4">
                    <Snowflake className="mt-1 size-4 shrink-0 text-muted" strokeWidth={1.6} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[16px]">
                        {i.recipe_id ? (
                          <Link href={`/recipes/${i.recipe_id}`} className="hover:underline">
                            {i.name}
                          </Link>
                        ) : (
                          i.name
                        )}
                      </p>
                      <p className="text-[12.5px] text-muted tabular">
                        {[
                          i.portions ? `${i.portions} Portionen` : null,
                          i.quantity ? `${i.quantity} ${i.unit ?? ""}`.trim() : null,
                          i.location,
                          i.vacuum ? "vakuumiert" : null,
                          i.frozen_on ? `eingefroren ${formatDate(i.frozen_on)}` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      {i.notes && <p className="mt-1 text-[13px] text-muted">{i.notes}</p>}
                    </div>
                    {i.use_by && (
                      <Badge tone={overdue ? "outline" : soon ? "gold" : "neutral"} className={overdue ? "border-danger text-danger" : ""}>
                        {overdue ? "Abgelaufen" : "Verbrauchen bis"} {formatDate(i.use_by)}
                      </Badge>
                    )}
                    <div className="flex gap-1">
                      {i.portions && i.portions > 1 && (
                        <Button size="sm" variant="ghost" onClick={() => void stock.update(i.id, { portions: i.portions! - 1 })}>
                          −1 Portion
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => void stock.update(i.id, { consumed_at: new Date().toISOString() })} title="Aufgebraucht">
                        <Check /> Aufgebraucht
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {consumed.length > 0 && (
            <div className="mt-6">
              <button type="button" className="text-[13px] text-accent-ink underline" onClick={() => setShowConsumed((s) => !s)}>
                {showConsumed ? "Aufgebrauchte ausblenden" : `Aufgebrauchte anzeigen (${consumed.length})`}
              </button>
              {showConsumed && (
                <ul className="mt-3 divide-y divide-line text-[13.5px] text-muted">
                  {consumed.map((i) => (
                    <li key={i.id} className="flex items-center gap-3 py-2">
                      <span className="flex-1 line-through">{i.name}</span>
                      <button type="button" onClick={() => void stock.update(i.id, { consumed_at: null })} className="underline">
                        Zurückholen
                      </button>
                      <button type="button" aria-label="Endgültig löschen" onClick={() => void stock.remove([i.id])}>
                        <Trash2 className="size-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        <form onSubmit={(e) => void add(e)} className="flex flex-col gap-3 self-start rounded-lg border border-line bg-surface p-5">
          <p className="eyebrow">Neuer Vorrat</p>
          <Field label="Bezeichnung">
            <Input value={form.name} onChange={(e) => set({ name: e.target.value })} required />
          </Field>
          <div className="grid grid-cols-3 gap-2">
            <Field label="Portionen">
              <Input type="number" min={0} value={form.portions} onChange={(e) => set({ portions: e.target.value })} />
            </Field>
            <Field label="Menge">
              <Input inputMode="decimal" value={form.quantity} onChange={(e) => set({ quantity: e.target.value })} />
            </Field>
            <Field label="Einheit">
              <Input value={form.unit} onChange={(e) => set({ unit: e.target.value })} placeholder="g, ml" />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Eingefroren am">
              <Input type="date" value={form.frozen_on} onChange={(e) => set({ frozen_on: e.target.value })} />
            </Field>
            <Field label="Verbrauchen bis">
              <Input type="date" value={form.use_by} onChange={(e) => set({ use_by: e.target.value })} />
            </Field>
          </div>
          <div className="flex flex-wrap gap-2 text-[12.5px]">
            {[1, 2, 3].map((m) => (
              <button key={m} type="button" className="rounded-full border border-line-strong px-2.5 py-1" onClick={() => set({ use_by: addMonths(form.frozen_on || today(), m) })}>
                +{m} {m === 1 ? "Monat" : "Monate"}
              </button>
            ))}
          </div>
          <Field label="Ort">
            <Input value={form.location} onChange={(e) => set({ location: e.target.value })} />
          </Field>
          <label className="flex items-center gap-2 text-[14px]">
            <input type="checkbox" checked={form.vacuum} onChange={(e) => set({ vacuum: e.target.checked })} /> Vakuumiert
          </label>
          <Field label="Notiz">
            <Input value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
          </Field>
          <Button type="submit">
            <Snowflake /> Eintragen
          </Button>
        </form>
      </div>
    </div>
  );
}
