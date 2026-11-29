"use client";

import { Cloud, Download, HardDrive, Map, Sparkles, Upload } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { ThemeSwitch } from "@/components/shell/theme";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/section";
import { downloadExport, readImport, resetAll } from "@/lib/data/backup";
import { useDB, useHydrated, useNow, useStoreError } from "@/lib/data/hooks";
import { addSampleData, hasSampleData, removeSampleData } from "@/lib/data/sample";
import { store } from "@/lib/data/store";
import { formatDateTime, formatTemperature, formatCHF, formatDate } from "@/lib/format";
import { MODULES } from "@/lib/modules";

function Section({ id, title, intro, children }: { id?: string; title: string; intro?: string; children: ReactNode }) {
  return (
    <section id={id} className="grid scroll-mt-24 gap-6 border-t border-line py-10 md:grid-cols-[260px_1fr] md:gap-12">
      <div>
        <h2 className="display text-2xl">{title}</h2>
        {intro && <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{intro}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function Row({ icon: Icon, title, detail, status }: { icon: typeof Cloud; title: string; detail: string; status: ReactNode }) {
  return (
    <li className="flex items-start gap-4 py-4">
      <Icon className="mt-0.5 size-[18px] shrink-0 text-muted" strokeWidth={1.6} />
      <div className="min-w-0 flex-1">
        <p className="text-[15px]">{title}</p>
        <p className="mt-0.5 text-[13px] text-muted">{detail}</p>
      </div>
      <div className="shrink-0">{status}</div>
    </li>
  );
}

type Notice = { tone: "ok" | "error"; text: string } | null;

export function SettingsView() {
  const db = useDB();
  const hydrated = useHydrated();
  const storeError = useStoreError();
  const fileInput = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<Notice>(null);

  const counts = [
    ["Rezepte", db.recipes.length],
    ["Restaurants", db.restaurants.length],
    ["Besuche", db.visits.length],
    ["Inspirationen", db.inspirations.length],
    ["Menüs", db.menus.length],
    ["Kochsessions", db.cookingSessions.length],
  ] as const;
  const sample = hasSampleData(db);

  async function onImport(file: File) {
    const result = readImport(await file.text());
    if (!result.ok) {
      setNotice({ tone: "error", text: `Import fehlgeschlagen. ${result.error}` });
      return;
    }
    const n = result.db.recipes.length + result.db.restaurants.length;
    if (!window.confirm(`Backup mit ${n} Rezepten und Restaurants importieren? Die aktuellen Daten in diesem Browser werden ersetzt.`)) return;
    try {
      store.replace(result.db);
      setNotice({ tone: "ok", text: "Backup importiert." });
    } catch {
      setNotice({ tone: "error", text: "Import konnte nicht gespeichert werden." });
    }
  }

  const now = useNow();

  return (
    <div className="animate-fade-up">
      <PageHeader eyebrow="Settings" title="Einstellungen" intro="Darstellung, Datenhaltung und Verbindungen von HEDONIST." />

      <Section title="Darstellung" intro="Hell, dunkel oder automatisch nach Systemeinstellung.">
        <ThemeSwitch />
      </Section>

      <Section
        id="daten"
        title="Daten & Backup"
        intro="Solange keine Cloud verbunden ist, liegen alle Daten ausschliesslich im Speicher dieses Browsers. Exportiere regelmässig ein Backup."
      >
        <div className="rounded-lg border border-line bg-surface p-5">
          <div className="flex items-center gap-2">
            <HardDrive className="size-4 text-muted" strokeWidth={1.6} />
            <p className="text-[15px] font-medium">Lokaler Modus</p>
            <Badge tone="gold">Prototyp-Speicher</Badge>
          </div>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            Kein Sync zwischen Geräten, kein automatisches Backup. Das Löschen der Browserdaten entfernt auch deine
            HEDONIST-Daten.
          </p>
          {storeError && <p className="mt-3 rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger">{storeError.message}</p>}
          <dl className="mt-5 grid grid-cols-3 gap-4 border-t border-line pt-4 sm:grid-cols-6">
            {counts.map(([label, n]) => (
              <div key={label}>
                <dt className="text-[11.5px] text-muted">{label}</dt>
                <dd className="display text-2xl tabular">{hydrated ? n : "–"}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <Button onClick={() => downloadExport(db)}>
            <Download /> Backup exportieren (JSON)
          </Button>
          <Button variant="outline" onClick={() => fileInput.current?.click()}>
            <Upload /> Backup importieren
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onImport(f);
              e.target.value = "";
            }}
          />
        </div>
        {notice && (
          <p role="status" className={`mt-3 text-[13px] ${notice.tone === "error" ? "text-danger" : "text-accent-ink"}`}>
            {notice.text}
          </p>
        )}

        <div className="mt-8 flex flex-col gap-3 border-t border-line pt-6">
          <p className="eyebrow">Beispieldaten</p>
          <p className="text-[13px] text-muted">
            Fiktive Rezepte, Restaurants und Menüs zum Erkunden der Oberfläche. Beispielrestaurants enthalten bewusst keine
            Auszeichnungen.
          </p>
          <div className="flex flex-wrap gap-2">
            {sample ? (
              <Button variant="outline" onClick={() => store.update(removeSampleData)}>
                Beispieldaten entfernen
              </Button>
            ) : (
              <Button variant="outline" onClick={() => store.update(addSampleData)}>
                Beispieldaten laden
              </Button>
            )}
            <Button
              variant="danger"
              onClick={() => {
                if (window.confirm("Wirklich alle HEDONIST-Daten in diesem Browser löschen? Dies kann nicht rückgängig gemacht werden.")) {
                  resetAll();
                  setNotice({ tone: "ok", text: "Alle lokalen Daten wurden gelöscht." });
                }
              }}
            >
              Alle lokalen Daten löschen
            </Button>
          </div>
        </div>
      </Section>

      <Section title="Verbindungen" intro="Externe Dienste. API-Schlüssel werden ausschliesslich serverseitig verwaltet, nie im Browser.">
        <ul className="divide-y divide-line border-y border-line">
          <Row icon={Cloud} title="Supabase" detail="Datenbank, Login, Bildspeicher und Sync. Schema mit Zugriffsschutz ist vorbereitet." status={<Badge tone="outline">Nicht verbunden</Badge>} />
          <Row icon={Sparkles} title="Claude API" detail="HEDONIST AI und Sous-Chef, mit monatlichem Kostenlimit." status={<Badge tone="gold">Phase 5</Badge>} />
          <Row icon={Map} title="Karten (MapLibre)" detail="Kartenansicht der Restaurant Collection." status={<Badge tone="gold">Phase 4</Badge>} />
        </ul>
      </Section>

      <Section title="Region & Format" intro="Schweizer Standard. Schweizer Rechtschreibung ohne Eszett.">
        <dl className="grid grid-cols-2 gap-x-8 gap-y-4 text-[14px] sm:grid-cols-3">
          {[
            ["Sprache", "Deutsch (Schweiz)"],
            ["Zeitzone", "Europe/Zurich"],
            ["Datum & Zeit", now ? formatDateTime(now) : "–"],
            ["Währung", formatCHF(1234.5)],
            ["Temperatur", formatTemperature(180)],
            ["Masseinheiten", "metrisch (g, kg, ml, l)"],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-[12px] text-muted">{k}</dt>
              <dd className="mt-0.5 tabular">{v}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section title="Roadmap" intro="Was implementiert ist und was folgt.">
        <ul className="divide-y divide-line border-y border-line">
          {[...MODULES].sort((a, b) => a.phase - b.phase).map((m) => (
            <li key={m.key} className="flex items-center gap-3 py-3 text-[14px]">
              <m.icon className="size-4 text-muted" strokeWidth={1.6} />
              <span className="flex-1">{m.label}</span>
              {m.status === "available" ? <Badge tone="accent">Implementiert</Badge> : <Badge tone="outline">Phase {m.phase}</Badge>}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[12px] text-muted">Stand {now ? formatDate(now) : "–"} · Version 0.1 (Phase 1 – Foundation)</p>
      </Section>
    </div>
  );
}
