# HEDONIST – Personal Culinary Operating System

*Discover. Create. Cook. Experience.*

Persönliche Web-App für Rezeptentwicklung, Kochen, Restaurants und kulinarische Inspiration.

## Status (Version 0.2 – Phase 1 «Foundation» + Cloud & Zugang)

| Bereich | Status | Hinweis |
|---|---|---|
| Designsystem, Navigation, Dashboard, Settings | **implementiert** | |
| Supabase (Projekt `hedonist`, Region Zürich) | **live** | Schema, RLS, Storage, Auth |
| Login, Registrierung, Passwort zurücksetzen | **implementiert, E2E-getestet** | E-Mail + Passwort (min. 10 Zeichen) |
| Zugangsfreigabe | **implementiert, E2E-getestet** | Owner (`app_config.owner_email`) ist Admin; neue Konten warten auf Freigabe |
| Admin-Leseansicht aller Mitglieder | **implementiert, E2E-getestet** | nur lesen, per RLS erzwungen; in den Nutzungsbedingungen offengelegt |
| Nutzungsbedingungen mit Zustimmung | **implementiert** | Version + Zeitpunkt in `profiles` |
| Cloud-Speicherung aller Daten | **implementiert, E2E-getestet** | Browser-Speicher aus Phase 1 kann in den Einstellungen übernommen werden |
| Hosting (Vercel) | **live** | https://hedonist-pink.vercel.app – Produktion öffentlich (App-Login), Previews durch Vercel geschützt; Deploy: `npx vercel deploy --prod` |
| Kochbuch: Übersicht, Suche (Name, Zutat, Kategorie, Herkunft), Filter, Kollektionen, Favoriten | **implementiert, E2E-getestet** | `/recipes` |
| Rezeptseite: Mengenrechner (Personen/Stück, Bereiche), Abhaken, alle Abschnitte, Bewertung, Notizen | **implementiert, E2E-getestet** | Original-Mengen bleiben unverändert |
| Rezept erstellen, bearbeiten, duplizieren, löschen; Versionshistorie mit Wiederherstellen | **implementiert, E2E-getestet** | Bearbeiten erzeugt eine neue Version |
| Fotos (privater Speicher), Titelbild | **implementiert, E2E-getestet** | |
| Kochmodus: grosse Schrift, Schritte, mehrere Timer, Bildschirm wachhalten, Fortschritt | **implementiert, E2E-getestet** | Wachhalten nur wo vom Browser unterstützt |
| Einkaufsliste aus mehreren Rezepten, Zusammenfassung kompatibler Einheiten | **implementiert, E2E-getestet** | |
| Vorräte (Tiefkühl, Vorratssaucen) | **implementiert, E2E-getestet** | |
| Drucken / PDF (Rezept und ganzes Kochbuch mit Inhaltsverzeichnis) | **implementiert** | über den Druckdialog des Browsers |
| Import der 30 HEDONIST-Rezepte | **erledigt** | `scripts/import_hedonist_json.py`, Originaltext pro Rezept gespeichert |
| Meine Weinwelt: Keller / getrunken / Wunschliste, Verkostungen, Trinkfenster, Etikett, Rezept-Verknüpfung, externe Bewertungen nur mit Quelle | **implementiert, E2E-getestet** | `/wine` |
| Fotos aus dem PowerPoint-Kochbuch | **erledigt** | `scripts/load-pptx-photos.ts`; Anrichtebeispiele als Schrittbilder, nie als Titelbild |
| Restaurant Collection, Karte | geplant – Phase 4 | |
| HEDONIST AI, Inspiration | geplant – Phase 5 | |
| Menu Studio, Einkaufsliste, Bild/Sprache, PWA offline | geplant – Phase 6 | |

Geplante Module zeigen eine ehrliche Platzhalterseite. Es gibt keine simulierten Funktionen.

## Entwicklung

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # Unit-Tests (Formatierung, Selektoren, Backup)
npm run typecheck
npm run lint
npm run build
npm run test:db    # Datenbanktests (lokales PostgreSQL, siehe unten)
```

`.env.local` (siehe `.env.example`) enthält nur öffentliche Werte (Supabase-URL und Publishable Key).

Datenbanktests (benötigen ein lokales PostgreSQL ≥ 15):

```bash
PGHOST=... PGPORT=... PGUSER=postgres npm run test:db
```

`supabase/tests/supabase_shim.sql` bildet `auth.uid()`, Rollen und Storage minimal nach; die Tests prüfen, dass Nutzer B keine Daten von Nutzer A lesen, ändern oder an dessen Datensätze anhängen kann, dass anonyme Zugriffe nichts sehen, und dass Löschungen kaskadieren.

## Architektur

- **Next.js 16 (App Router, Cache Components)**, React 19, TypeScript, Tailwind CSS 4.
- **UI-Komponenten** im shadcn/ui-Stil (cva + tailwind-merge), bewusst ohne zusätzliche Laufzeitabhängigkeiten. Icons: lucide-react.
- **Schriften:** Cormorant Garamond (redaktionelle Überschriften), Instrument Sans (funktionale Inhalte), selbst gehostet via `next/font`.
- **Daten:** Domänenmodell in `src/lib/data/types.ts` spiegelt das SQL-Schema. Der lokale Store (`store.ts`) ist ein externer Store für `useSyncExternalStore`; Validierung mit zod (`schema.ts`).
- **Module** sind zentral in `src/lib/modules.ts` registriert (Navigation, Phase, Status).
- **Lokalisierung:** `src/lib/format.ts` – de-CH, CHF, °C, 24 h, TT.MM.JJJJ, immer Europe/Zurich (unabhängig von der Gerätezeitzone).

### Datenmodell (Kurzfassung)

`recipes` → `recipe_versions` (vollständige Snapshots; Status *draft / proposal / active / superseded / rejected*) → `recipe_components` → `recipe_ingredients`, `recipe_steps` (+ `step_ingredients`).
KI-Vorschläge werden als Version mit Status `proposal` gespeichert und ersetzen die aktive Version nur nach expliziter Zustimmung (max. eine aktive Version pro Rezept, per Index erzwungen).

Weitere Tabellen: `cooking_sessions`, `restaurants`, `restaurant_awards` (immer mit Quelle und Prüfdatum), `restaurant_visits`, `visit_courses`, `visit_ratings`, `inspirations`, `entity_links` (Besuch → Inspiration → Rezept …), `menus`, `menu_courses`, `media`, `kitchen_equipment`, `ai_conversations`, `ai_messages`, `ai_usage` (nur serverseitig beschreibbar, für das Kostenlimit).

## Entscheidungen (Phase 1)

1. **Datenschicht:** Die App hält die Daten des angemeldeten Kontos als Cache im Browser (`store.ts`); jede Änderung wird zuerst in Supabase gespeichert und danach neu geladen. Alle Abfragen filtern explizit nach `user_id`, weil Admins per RLS alle Zeilen lesen dürfen.
6. **Zugang:** E-Mail-Bestätigung ist deaktiviert, die Freigabe durch den Admin ist die eigentliche Sperre. Das Owner-Konto wurde vorab angelegt, damit niemand die Owner-Adresse registrieren kann.
7. **Proxy (`src/proxy.ts`):** leitet abgemeldete Besucher auf `/login`; das ist nur eine optimistische Prüfung, die Sicherheit liegt in RLS.
2. **Composite Foreign Keys `(parent_id, user_id)`** in allen Untertabellen: Datensätze können nie an fremde Elterndatensätze gehängt werden, auch nicht bei Fehlern in der App.
3. **Kontrast:** Olive (#747C60) erreicht auf Ivory nur 3,9:1. Für kleinen Text wird ein abgeleitetes Olive (#5C634B, 5,6:1) verwendet. Muted Gold ist im Light Mode nur dekorativ.
4. **Zeitabhängige Inhalte** (Begrüssung, Datum) werden nur im Browser berechnet (`useNow`), nie ins statische HTML eingebacken.
5. **Theme ohne Flackern** per Inline-Script vor dem ersten Rendern.

## Backup-Konzept

- **Code:** privates GitHub-Repository. Vercel ist verbunden: jeder Push auf `main` wird automatisch veröffentlicht.
- **Daten, automatisch:** Vercel Cron (`vercel.json`, sonntags 02:17 UTC) ruft `/api/cron/backup` auf und schreibt pro Konto eine vollständige JSON-Kopie aller Tabellen in den privaten Bucket `backups` (`<userId>/hedonist-<Datum>.json`); die letzten 12 bleiben. Liste, Download und «Jetzt sichern» unter Einstellungen → Daten & Backup. Fotos bleiben im Bucket `media` (die Kopie enthält die Verweise).
- **Daten, manuell:** JSON-Export/-Import in Settings (validiert, ersetzt erst nach Bestätigung).

## Risiken, Kosten, Einschränkungen

- **Lokaler Modus:** kein Sync, Datenverlust beim Löschen der Browserdaten, Speichergrenze ca. 5 MB (Bilder daher erst mit Supabase Storage).
- **Supabase:** Gratis-Tier reicht für eine Person; Projekte pausieren nach Inaktivität. Pro-Plan ca. USD 25/Monat.
- **Claude API:** Kosten pro Nutzung; geplant sind ein monatliches Budget (`profiles.ai_monthly_budget_chf`) und Protokollierung in `ai_usage`. Schlüssel nur serverseitig.
- **Vercel:** Hobby-Plan reicht für den persönlichen Gebrauch.
