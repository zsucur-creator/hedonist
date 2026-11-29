"use client";

import { Check, Cloud, Download, Eye, KeyRound, LogOut, Map, Sparkles, Upload, X } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { ThemeSwitch } from "@/components/shell/theme";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/section";
import { useMembers } from "@/lib/auth/admin";
import { signOut, useSession } from "@/lib/auth/session";
import { downloadExport, readImport } from "@/lib/data/backup";
import { useDB, useNow, useStoreState } from "@/lib/data/hooks";
import { clearLegacy, readLegacy } from "@/lib/data/legacy";
import { hasSampleData } from "@/lib/data/sample";
import { store } from "@/lib/data/store";
import { formatCHF, formatDate, formatDateTime, formatTemperature } from "@/lib/format";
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

const ACCESS_LABEL = { pending: "Wartet", approved: "Freigegeben", rejected: "Abgelehnt" } as const;

function MembersSection() {
  const { isAdmin, members, error, setStatus } = useMembers();
  const [working, setWorking] = useState<string | null>(null);
  if (!isAdmin) return null;
  const others = members.filter((m) => m.role !== "admin");

  async function decide(id: string, status: "approved" | "rejected") {
    setWorking(id);
    await setStatus(id, status);
    setWorking(null);
  }

  return (
    <Section
      id="mitglieder"
      title="Mitglieder & Freigaben"
      intro="Neue Registrierungen warten hier auf deine Freigabe. Als Administrator kannst du die Inhalte freigegebener Mitglieder lesen, aber nicht verändern."
    >
      {error && <p className="mb-3 text-[13px] text-danger">{error}</p>}
      {others.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line-strong px-5 py-6 text-[13.5px] text-muted">
          Noch keine weiteren Registrierungen. Neue Personen können sich unter «Zugang beantragen» auf der Anmeldeseite registrieren.
        </p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {others.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 py-4">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px]">{m.email}</p>
                <p className="mt-0.5 text-[12.5px] text-muted tabular">
                  Registriert {formatDate(m.created_at)}
                  {" · "}
                  {m.terms_accepted_at
                    ? `Nutzungsbedingungen akzeptiert (${formatDate(m.terms_accepted_at)})`
                    : "Nutzungsbedingungen nicht bestätigt"}
                </p>
              </div>
              <Badge tone={m.status === "approved" ? "accent" : m.status === "pending" ? "gold" : "outline"}>{ACCESS_LABEL[m.status]}</Badge>
              <div className="flex gap-2">
                {m.status !== "approved" && (
                  <Button size="sm" disabled={working === m.id || !m.terms_accepted_at} onClick={() => void decide(m.id, "approved")}>
                    <Check /> Freigeben
                  </Button>
                )}
                {m.status !== "rejected" && (
                  <Button size="sm" variant="outline" disabled={working === m.id} onClick={() => void decide(m.id, "rejected")}>
                    <X /> {m.status === "approved" ? "Sperren" : "Ablehnen"}
                  </Button>
                )}
                {m.status === "approved" && (
                  <ButtonLink size="sm" variant="ghost" href={`/members?u=${m.id}`}>
                    <Eye /> Ansehen
                  </ButtonLink>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function AiStatus() {
  const [s, setS] = useState<{ configured: boolean; spentChf: number; budgetChf: number } | null>(null);
  const [budget, setBudget] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/ai/status")
      .then((r) => r.json())
      .then((j) => {
        if (j && typeof j.budgetChf === "number") {
          setS(j);
          setBudget(String(j.budgetChf));
        }
      })
      .catch(() => {});
  }, []);
  async function saveBudget() {
    const value = Number(budget.replace(",", "."));
    if (!(value >= 0)) return setMsg("Bitte einen gültigen Betrag eingeben.");
    const { data } = await supabase().auth.getUser();
    const { error } = await supabase().from("profiles").update({ ai_monthly_budget_chf: value }).eq("id", data.user!.id);
    setMsg(error ? error.message : "Budget gespeichert.");
    if (!error && s) setS({ ...s, budgetChf: value });
  }
  return (
    <li className="flex flex-wrap items-start gap-4 py-4">
      <Sparkles className="mt-0.5 size-[18px] shrink-0 text-muted" strokeWidth={1.6} />
      <div className="min-w-0 flex-1">
        <p className="text-[15px]">HEDONIST KI (Claude)</p>
        <p className="mt-0.5 text-[13px] text-muted">Fotos erkennen, Rezepte verbessern, Sous-Chef im Kochmodus. Kosten pro Anfrage meist CHF 0.01–0.30.</p>
        {s && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px]">
            <span className="tabular">Diesen Monat: {formatCHF(s.spentChf)} von</span>
            <input value={budget} onChange={(e) => setBudget(e.target.value)} inputMode="decimal" className="h-8 w-20 rounded-md border border-line-strong bg-surface px-2 tabular" aria-label="Monatsbudget CHF" />
            <span>CHF</span>
            <Button size="sm" variant="outline" onClick={() => void saveBudget()}>
              Speichern
            </Button>
            {msg && <span className="text-muted">{msg}</span>}
          </div>
        )}
      </div>
      <Badge tone={s?.configured ? "accent" : "outline"}>{s ? (s.configured ? "Aktiv" : "Schlüssel fehlt") : "…"}</Badge>
    </li>
  );
}

function AutoBackups() {
  const [list, setList] = useState<{ name: string; createdAt: string | null; bytes: number | null; url: string | null }[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const load = () =>
    fetch("/api/backup")
      .then((r) => r.json())
      .then((j) => setList(Array.isArray(j.backups) ? j.backups : []))
      .catch(() => setList([]));
  useEffect(() => {
    void load();
  }, []);
  async function now() {
    setBusy(true);
    setMsg(null);
    const r = await fetch("/api/backup", { method: "POST" }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setMsg(r?.ok ? `Gesichert: ${j.rows} Einträge.` : (j.error ?? "Sicherung fehlgeschlagen."));
    setBusy(false);
    void load();
  }
  return (
    <div className="mt-5 rounded-lg border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[15px] font-medium">Automatische Sicherung</p>
        <Badge tone="accent">Wöchentlich</Badge>
        <Button size="sm" variant="outline" className="ml-auto" disabled={busy} onClick={() => void now()}>
          {busy ? "Sichert …" : "Jetzt sichern"}
        </Button>
      </div>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">
        Jeden Sonntag in der Nacht wird eine vollständige Kopie aller Rezepte, Versionen, Weine, Vorräte und Listen gespeichert. Die letzten 12 Sicherungen bleiben erhalten.
      </p>
      {msg && <p className="mt-2 text-[13px]">{msg}</p>}
      <ul className="mt-3 divide-y divide-line text-[13px]">
        {list === null && <li className="py-2 text-muted">Lädt …</li>}
        {list?.length === 0 && <li className="py-2 text-muted">Noch keine Sicherung vorhanden.</li>}
        {list?.map((b) => (
          <li key={b.name} className="flex items-center gap-3 py-2">
            <span className="tabular">{b.createdAt ? formatDateTime(b.createdAt) : b.name}</span>
            {b.bytes != null && <span className="text-muted tabular">{Math.max(1, Math.round(b.bytes / 1024))} KB</span>}
            {b.url && (
              <a href={b.url} className="ml-auto inline-flex items-center gap-1 text-accent hover:underline">
                <Download className="size-3.5" /> Herunterladen
              </a>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SettingsView() {
  const db = useDB();
  const session = useSession();
  const { busy, phase, error: storeError } = useStoreState();
  const fileInput = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [legacy, setLegacy] = useState(() => (typeof window === "undefined" ? null : readLegacy()));
  const now = useNow();
  const ready = phase === "ready";

  const counts = [
    ["Rezepte", db.recipes.length],
    ["Restaurants", db.restaurants.length],
    ["Besuche", db.visits.length],
    ["Inspirationen", db.inspirations.length],
    ["Menüs", db.menus.length],
    ["Kochsessions", db.cookingSessions.length],
  ] as const;
  const sample = hasSampleData(db);

  async function run(label: string, op: () => Promise<void>) {
    setNotice(null);
    try {
      await op();
      setNotice({ tone: "ok", text: label });
    } catch (e) {
      setNotice({ tone: "error", text: (e as Error).message });
    }
  }

  async function onImport(file: File) {
    const result = readImport(await file.text());
    if (!result.ok) {
      setNotice({ tone: "error", text: `Import fehlgeschlagen. ${result.error}` });
      return;
    }
    const n = result.db.recipes.length + result.db.restaurants.length;
    if (!window.confirm(`Backup mit ${n} Rezepten und Restaurants importieren? Deine aktuellen Daten werden dabei ersetzt.`)) return;
    await run("Backup importiert.", () => store.replaceAll(result.db));
  }

  return (
    <div className="animate-fade-up">
      <PageHeader eyebrow="Settings" title="Einstellungen" intro="Konto, Darstellung, Daten und Verbindungen von HEDONIST." />

      <Section id="konto" title="Konto">
        {session.status === "signedIn" && (
          <div className="flex flex-col gap-5">
            <dl className="grid grid-cols-2 gap-x-8 gap-y-4 text-[14px]">
              <div>
                <dt className="text-[12px] text-muted">E-Mail</dt>
                <dd className="mt-0.5 truncate">{session.email}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-muted">Rolle</dt>
                <dd className="mt-0.5">{session.role === "admin" ? "Administrator" : "Mitglied"}</dd>
              </div>
            </dl>
            <div className="flex flex-wrap gap-2">
              <ButtonLink variant="outline" href="/forgot-password">
                <KeyRound /> Passwort ändern
              </ButtonLink>
              <Button variant="outline" onClick={() => void signOut()}>
                <LogOut /> Abmelden
              </Button>
            </div>
          </div>
        )}
      </Section>

      <MembersSection />

      <Section title="Darstellung" intro="Hell, dunkel oder automatisch nach Systemeinstellung.">
        <ThemeSwitch />
      </Section>

      <Section
        id="daten"
        title="Daten & Backup"
        intro="Deine Daten sind in der Cloud gespeichert und auf all deinen Geräten verfügbar. Zusätzlich kannst du jederzeit ein eigenes Backup exportieren."
      >
        <div className="rounded-lg border border-line bg-surface p-5">
          <div className="flex items-center gap-2">
            <Cloud className="size-4 text-muted" strokeWidth={1.6} />
            <p className="text-[15px] font-medium">Supabase · Rechenzentrum Zürich</p>
            <Badge tone="accent">Verbunden</Badge>
          </div>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            Verschlüsselte Verbindung, Zugriff pro Konto in der Datenbank abgesichert.
          </p>
          {storeError && <p className="mt-3 rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger">{storeError}</p>}
          <dl className="mt-5 grid grid-cols-3 gap-4 border-t border-line pt-4 sm:grid-cols-6">
            {counts.map(([label, n]) => (
              <div key={label}>
                <dt className="text-[11.5px] text-muted">{label}</dt>
                <dd className="display text-2xl tabular">{ready ? n : "–"}</dd>
              </div>
            ))}
          </dl>
        </div>

        <AutoBackups />

        <div className="mt-5 flex flex-wrap gap-2">
          <Button disabled={!ready} onClick={() => downloadExport(db)}>
            <Download /> Backup exportieren (JSON)
          </Button>
          <Button variant="outline" disabled={!ready || busy} onClick={() => fileInput.current?.click()}>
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
        {busy && <p className="mt-3 text-[13px] text-muted">Wird gespeichert …</p>}
        {notice && !busy && (
          <p role="status" className={`mt-3 text-[13px] ${notice.tone === "error" ? "text-danger" : "text-accent-ink"}`}>
            {notice.text}
          </p>
        )}

        {legacy && (
          <div className="mt-6 rounded-lg border border-gold/60 bg-gold-soft/40 p-5">
            <p className="text-[14.5px] font-medium">Daten aus dem früheren Browser-Speicher gefunden</p>
            <p className="mt-1 text-[13px] text-muted">
              {legacy.recipes.length} Rezepte, {legacy.restaurants.length} Restaurants, {legacy.inspirations.length} Inspirationen. Du kannst sie in
              die Cloud übernehmen.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={busy}
                onClick={() =>
                  void run("Daten in die Cloud übernommen.", async () => {
                    await store.append(legacy);
                    clearLegacy();
                    setLegacy(null);
                  })
                }
              >
                In die Cloud übernehmen
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  if (window.confirm("Die Daten im Browser-Speicher verwerfen?")) {
                    clearLegacy();
                    setLegacy(null);
                  }
                }}
              >
                Verwerfen
              </Button>
            </div>
          </div>
        )}

        <div className="mt-8 flex flex-col gap-3 border-t border-line pt-6">
          <p className="eyebrow">Beispieldaten</p>
          <p className="text-[13px] text-muted">
            Fiktive Rezepte, Restaurants und Menüs zum Erkunden der Oberfläche. Beispielrestaurants enthalten bewusst keine
            Auszeichnungen.
          </p>
          <div className="flex flex-wrap gap-2">
            {sample ? (
              <Button variant="outline" disabled={busy} onClick={() => void run("Beispieldaten entfernt.", () => store.removeSample())}>
                Beispieldaten entfernen
              </Button>
            ) : (
              <Button variant="outline" disabled={busy || !ready} onClick={() => void run("Beispieldaten geladen.", () => store.addSample())}>
                Beispieldaten laden
              </Button>
            )}
            <Button
              variant="danger"
              disabled={busy || !ready}
              onClick={() => {
                if (window.confirm("Wirklich alle deine HEDONIST-Daten löschen? Dies kann nicht rückgängig gemacht werden. Exportiere vorher ein Backup.")) {
                  void run("Alle Daten wurden gelöscht.", () => store.reset());
                }
              }}
            >
              Alle meine Daten löschen
            </Button>
          </div>
        </div>
      </Section>

      <Section title="Verbindungen" intro="Externe Dienste. API-Schlüssel werden ausschliesslich serverseitig verwaltet, nie im Browser.">
        <ul className="divide-y divide-line border-y border-line">
          <Row icon={Cloud} title="Supabase" detail="Datenbank, Login und Bildspeicher in Zürich." status={<Badge tone="accent">Verbunden</Badge>} />
          <AiStatus />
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
        <p className="mt-3 text-[12px] text-muted">
          Stand {now ? formatDate(now) : "–"} · Version 0.2 (Phase 1 – Foundation, Cloud & Zugang) ·{" "}
          <Link href="/terms" className="underline underline-offset-2">
            Nutzungsbedingungen
          </Link>
        </p>
      </Section>
    </div>
  );
}
